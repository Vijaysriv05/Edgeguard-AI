package com.edgeguard.service;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.dto.RequestDtos.ManualAlertRequest;
import com.edgeguard.dto.RequestDtos.ManualSensorReadingRequest;
import com.edgeguard.dto.RequestDtos.SettingsPatchRequest;
import com.edgeguard.model.AlertAndSettingsModels.*;
import com.edgeguard.model.BiometricAndReportModels.*;
import com.edgeguard.model.SecurityEventModels.FusionAnalysisResult;
import com.edgeguard.model.SecurityEventModels.SecurityEventRecord;
import com.edgeguard.model.SensorModels.*;
import com.edgeguard.repository.AlertRepository;
import com.edgeguard.repository.BiometricAndReportRepository;
import com.edgeguard.repository.SecurityEventRepository;
import com.edgeguard.repository.SensorReadingRepository;
import com.edgeguard.repository.SystemSettingsRepository;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
public class DataStoreService {

    private final MongoConnectionManager mongoManager;
    private final SensorReadingRepository readingRepo;
    private final SecurityEventRepository eventRepo;
    private final AlertRepository alertRepo;
    private final SystemSettingsRepository settingsRepo;
    private final MultimodalFusionService fusionService;
    private final BiometricAndReportRepository bioReportRepo;

    private volatile SimulatedOutputState simulatedOutputs = new SimulatedOutputState(false, false, false);

    public DataStoreService(
        MongoConnectionManager mongoManager,
        SensorReadingRepository readingRepo,
        SecurityEventRepository eventRepo,
        AlertRepository alertRepo,
        SystemSettingsRepository settingsRepo,
        MultimodalFusionService fusionService,
        BiometricAndReportRepository bioReportRepo
    ) {
        this.mongoManager = mongoManager;
        this.readingRepo = readingRepo;
        this.eventRepo = eventRepo;
        this.alertRepo = alertRepo;
        this.settingsRepo = settingsRepo;
        this.fusionService = fusionService;
        this.bioReportRepo = bioReportRepo;
    }

    public DatabaseStatusInfo getDatabaseStatus() {
        return mongoManager.getStatus(new DatabaseStatusInfo.CollectionCounts(0, 0, 0, 0));
    }

    public SystemSettings getSettings() {
        return settingsRepo.getOrCreateDefault();
    }

    public SystemSettings updateSettings(SettingsPatchRequest patch) {
        SystemSettings s = getSettings();
        if (patch.getSystemName() != null) s.setSystemName(patch.getSystemName());
        if (patch.getLocationLabel() != null) s.setLocationLabel(patch.getLocationLabel());
        if (patch.getMonitoringEnabled() != null) s.setMonitoringEnabled(patch.getMonitoringEnabled());
        if (patch.getPollingIntervalMs() != null) s.setPollingIntervalMs(patch.getPollingIntervalMs());
        if (patch.getTemporalWindowSec() != null) s.setTemporalWindowSec(patch.getTemporalWindowSec());
        if (patch.getThresholds() != null) s.setThresholds(patch.getThresholds());
        if (patch.getSensorThresholds() != null) s.setSensorThresholds(patch.getSensorThresholds());
        if (patch.getSensorReliability() != null) s.setSensorReliability(patch.getSensorReliability());
        if (patch.getBiometrics() != null) s.setBiometrics(patch.getBiometrics());
        if (patch.getAlerts() != null) s.setAlerts(patch.getAlerts());
        s.setUpdatedAt(Instant.now().toString());
        return settingsRepo.save(s);
    }

    public SimulatedOutputState getSimulatedOutputs() {
        return simulatedOutputs;
    }

    public SimulatedOutputState silenceOutputs() {
        simulatedOutputs = new SimulatedOutputState(false, false, false);
        return simulatedOutputs;
    }

    public SensorReadingPayload buildManualReadingPayload(
        ManualSensorReadingRequest req,
        SystemSettings settings,
        String sourceOverride
    ) {
        String ts = Instant.now().toString();
        if (req.getEventTimestamp() != null && !req.getEventTimestamp().isBlank()) {
            try {
                ts = Instant.parse(req.getEventTimestamp().trim()).toString();
            } catch (Exception ignored) {
                throw new IllegalArgumentException("Event timestamp must be a valid ISO date/time.");
            }
        }
        SensorThresholdsConfig st = settings.getSensorThresholds() != null
            ? settings.getSensorThresholds()
            : new SensorThresholdsConfig();

        String pirStatus = normalizeChannelStatus(req.getPirStatus());
        String acStatus = normalizeChannelStatus(req.getAcousticStatus());
        String vibStatus = normalizeChannelStatus(req.getVibrationStatus());

        int pirVal = "offline".equals(pirStatus) ? 0 : (int) Math.round(req.getPirIntensity());
        double acVal = "offline".equals(acStatus) ? 0.0 : Math.round(req.getAcousticDb() * 10.0) / 10.0;
        int vibVal = "offline".equals(vibStatus) ? 0 : (int) Math.round(req.getVibrationIntensity());

        boolean pirMotion = !"offline".equals(pirStatus)
            && ((req.getPirMotionDetected() != null && req.getPirMotionDetected()) || pirVal >= st.getPirWarningMin());
        boolean acUnusual = !"offline".equals(acStatus)
            && ((req.getAcousticUnusualSound() != null && req.getAcousticUnusualSound()) || acVal >= st.getAcousticWarningMin());
        boolean vibTamper = !"offline".equals(vibStatus)
            && ((req.getVibrationTamperingDetected() != null && req.getVibrationTamperingDetected()) || vibVal >= st.getVibrationWarningMin());

        String acClass = "Ambient";
        if ("offline".equals(acStatus)) acClass = "Ambient";
        else if (req.getAcousticCategory() != null && !req.getAcousticCategory().isBlank() && !"Ambient".equals(req.getAcousticCategory())) {
            acClass = req.getAcousticCategory().trim();
        }
        else if (acVal >= st.getAcousticCriticalMin()) acClass = "Impulsive";
        else if (acVal >= st.getAcousticWarningMin() + 7.0) acClass = "Sustained Anomaly";
        else if (acVal >= st.getAcousticWarningMin()) acClass = "Elevated";

        String zone = (req.getZone() != null && !req.getZone().isBlank())
            ? req.getZone().trim()
            : "Perimeter Entry Zone A";
        String location = (req.getLocation() != null && !req.getLocation().isBlank())
            ? req.getLocation().trim()
            : "Main Entry Perimeter";

        String source = (sourceOverride != null && !sourceOverride.isBlank())
            ? sourceOverride
            : (req.getSource() != null && !req.getSource().isBlank() ? req.getSource().trim().toUpperCase(Locale.ROOT) : "MANUAL");

        SensorReadingPayload reading = new SensorReadingPayload();
        reading.setId("sr-" + UUID.randomUUID());
        reading.setSubmissionId(req.getSubmissionId());
        reading.setDeviceId(req.getDeviceId().trim());
        reading.setZone(zone);
        reading.setLocation(location);
        reading.setNotes(req.getNotes() != null ? req.getNotes().trim() : null);
        reading.setTimestamp(ts);
        reading.setSource(source);
        reading.setScenarioId("manual");
        reading.setPir(new PirSensorData(pirMotion, pirVal, pirStatus, settings.getSensorReliability().getPir(), zone));
        reading.setAcoustic(new AcousticSensorData(acVal, acUnusual, acClass, acStatus, settings.getSensorReliability().getAcoustic()));
        reading.setVibration(new VibrationSensorData(vibVal, vibTamper, location, vibStatus, settings.getSensorReliability().getVibration()));
        return reading;
    }

    public Map<String, Object> processAndSaveReading(SensorReadingPayload reading, boolean suppressOutputs) {
        // Idempotency guard against duplicate identical submissionId
        if (reading.getSubmissionId() != null && !reading.getSubmissionId().isBlank()) {
            SecurityEventRecord existingEvent = eventRepo.findBySubmissionId(reading.getSubmissionId());
            if (existingEvent != null) {
                AlertRecord existingAlert = alertRepo.findByEventId(existingEvent.getId());
                Map<String, Object> dup = new LinkedHashMap<>();
                dup.put("reading", existingEvent.getReading());
                dup.put("event", existingEvent);
                dup.put("alert", existingAlert);
                dup.put("simulatedOutputs", simulatedOutputs);
                dup.put("duplicate", true);
                dup.put("duplicatePrevented", true);
                dup.put("message", "Duplicate submission prevented for submissionId " + reading.getSubmissionId() + ".");
                return dup;
            }
        }

        SystemSettings settings = getSettings();
        List<SensorReadingPayload> recentBuffer = readingRepo.findRecentAscending(30);
        FusionAnalysisResult analysis = fusionService.analyze(reading, recentBuffer, settings);
        reading.setOverallStatus(analysis.getOverallStatus());

        long nextSeq = 1001L + eventRepo.countAll();
        String eventCode = "EG-" + nextSeq;

        SecurityEventRecord event = new SecurityEventRecord();
        event.setId("evt-" + UUID.randomUUID());
        event.setEventCode(eventCode);
        event.setSubmissionId(reading.getSubmissionId());
        event.setDeviceId(reading.getDeviceId());
        event.setTimestamp(reading.getTimestamp());
        event.setScenarioId(reading.getScenarioId() != null ? reading.getScenarioId() : "manual");
        event.setSource(reading.getSource() != null ? reading.getSource() : "MANUAL");
        event.setOverallStatus(analysis.getOverallStatus());
        event.setReading(reading);
        event.setAnalysis(analysis);
        event.setStatus("Normal".equals(analysis.getOverallStatus()) ? "Cleared" : "Logged");

        AlertRecord generatedAlert = null;
        boolean shouldAlert = ("Critical".equals(analysis.getOverallStatus()) && settings.getAlerts().isAutoGenerateOnCritical())
            || ("Warning".equals(analysis.getOverallStatus()) && settings.getAlerts().isAutoGenerateOnSuspicious());

        if (shouldAlert) {
            boolean isCrit = "Critical".equals(analysis.getOverallStatus());
            SimulatedOutputState outputs = new SimulatedOutputState(
                !suppressOutputs && isCrit && settings.getAlerts().isBuzzerSimulationEnabled(),
                !suppressOutputs && settings.getAlerts().isLedSimulationEnabled(),
                !suppressOutputs && isCrit
            );
            if (!suppressOutputs) {
                this.simulatedOutputs = outputs;
            }
            generatedAlert = new AlertRecord();
            generatedAlert.setId("alt-" + UUID.randomUUID());
            generatedAlert.setEventId(event.getId());
            generatedAlert.setEventCode(eventCode);
            generatedAlert.setDeviceId(reading.getDeviceId());
            generatedAlert.setZone(reading.getZone());
            generatedAlert.setCategory("SENSOR_FUSION");
            generatedAlert.setSource(reading.getSource());
            generatedAlert.setTimestamp(reading.getTimestamp());
            generatedAlert.setSeverity(isCrit ? "Critical" : "Warning");
            generatedAlert.setThreatScore(analysis.getThreatScore());
            generatedAlert.setTitle(isCrit
                ? "Critical Sensor Alert (" + eventCode + " · " + reading.getDeviceId() + ")"
                : "Warning Sensor Threshold Exceeded (" + eventCode + " · " + reading.getDeviceId() + ")");
            generatedAlert.setMessage(analysis.getExplanation());
            generatedAlert.setRecommendedResponse(analysis.getRecommendedAction());
            generatedAlert.setSimulatedOutputs(outputs);
        }

        List<String> offlineSensors = new ArrayList<>();
        if ("offline".equalsIgnoreCase(reading.getPir().getStatus())) offlineSensors.add("PIR Motion");
        if ("offline".equalsIgnoreCase(reading.getAcoustic().getStatus())) offlineSensors.add("Acoustic Sound");
        if ("offline".equalsIgnoreCase(reading.getVibration().getStatus())) offlineSensors.add("Piezo Vibration");

        AlertRecord offlineAlert = null;
        if (!offlineSensors.isEmpty()) {
            offlineAlert = new AlertRecord();
            offlineAlert.setId("alt-" + UUID.randomUUID());
            offlineAlert.setEventId("offline-" + event.getId());
            offlineAlert.setEventCode(eventCode);
            offlineAlert.setDeviceId(reading.getDeviceId());
            offlineAlert.setZone(reading.getZone());
            offlineAlert.setCategory("SENSOR_OFFLINE");
            offlineAlert.setSource(reading.getSource());
            offlineAlert.setTimestamp(reading.getTimestamp());
            offlineAlert.setSeverity(offlineSensors.size() >= 2 ? "Critical" : "Warning");
            offlineAlert.setThreatScore(analysis.getThreatScore());
            offlineAlert.setTitle("Sensor Channel Offline (" + String.join(", ", offlineSensors) + " · " + eventCode + ")");
            offlineAlert.setMessage(String.join(" and ", offlineSensors) + " marked offline during " + eventCode + ".");
            offlineAlert.setRecommendedResponse("Inspect physical sensor wiring, power supply, and ESP32/edge node bus connectivity.");
            offlineAlert.setSimulatedOutputs(new SimulatedOutputState(false, !suppressOutputs && settings.getAlerts().isLedSimulationEnabled(), false));
        }

        SecurityReportRecord report = new SecurityReportRecord();
        report.setId("rpt-" + UUID.randomUUID());
        report.setReportCode("RPT-" + (5001L + bioReportRepo.findAllReportsDesc().size()));
        report.setReportType("SENSOR_FUSION");
        report.setTimestamp(reading.getTimestamp());
        report.setSecurityZone(reading.getZone());
        report.setLocation(reading.getLocation());
        report.setSourceRefId(event.getId());
        report.setSourceRefCode(eventCode);
        report.setFusionResult(analysis.getOverallStatus() + " · " + analysis.getClassification());
        report.setThreatScore(analysis.getThreatScore());
        report.setThreatClassification(analysis.getClassification());
        report.setIndividualSensorAnalysis(analysis.getSensorEvaluations());
        report.setExplanation(analysis.getExplanation());
        report.setRecommendedAction(analysis.getRecommendedAction());

        // Persist strictly to MongoDB Atlas via repositories
        readingRepo.save(reading);
        eventRepo.save(event);
        if (generatedAlert != null) {
            alertRepo.save(generatedAlert);
        }
        if (offlineAlert != null) {
            alertRepo.save(offlineAlert);
        }
        bioReportRepo.saveReport(report);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("reading", reading);
        result.put("event", event);
        result.put("alert", generatedAlert != null ? generatedAlert : offlineAlert);
        result.put("simulatedOutputs", simulatedOutputs);
        result.put("report", report);
        return result;
    }

    public SensorReadingPayload getLatestReading() {
        return readingRepo.findLatest();
    }

    public List<SensorReadingPayload> getRecentReadings(int limit) {
        return readingRepo.findRecentAscending(limit);
    }

    public List<SensorReadingPayload> getReadingHistoryDescending(int limit) {
        return readingRepo.findHistoryDescending(limit);
    }

    public Map<String, Object> listEvents(
        String search, String severity, String dateFrom, String dateTo,
        String sortBy, String sortDir, int page, int pageSize
    ) {
        List<SecurityEventRecord> all = eventRepo.findAllDescending();

        String q = search == null ? "" : search.trim().toLowerCase();
        Long fromMs = (dateFrom != null && !dateFrom.isBlank()) ? Instant.parse(dateFrom + "T00:00:00Z").toEpochMilli() : null;
        Long toMs = (dateTo != null && !dateTo.isBlank()) ? Instant.parse(dateTo + "T23:59:59Z").toEpochMilli() : null;

        List<SecurityEventRecord> filtered = new ArrayList<>();
        for (SecurityEventRecord ev : all) {
            String evClass = ev.getAnalysis() != null ? ev.getAnalysis().getClassification() : "";
            String evOverall = resolveOverallStatus(ev);
            if (severity != null && !"All".equals(severity) && !severity.isBlank()) {
                if (!severity.equalsIgnoreCase(evOverall) && !severity.equalsIgnoreCase(evClass)) {
                    continue;
                }
            }
            long ts = Instant.parse(ev.getTimestamp()).toEpochMilli();
            if (fromMs != null && ts < fromMs) continue;
            if (toMs != null && ts > toMs) continue;
            if (!q.isEmpty()) {
                String hay = (ev.getEventCode() + " " + safeStr(ev.getDeviceId()) + " " + safeStr(ev.getSource())
                    + " " + evOverall + " " + evClass + " "
                    + (ev.getAnalysis() != null ? safeStr(ev.getAnalysis().getExplanation()) : "")
                    + " " + safeStr(ev.getStatus())).toLowerCase();
                if (!hay.contains(q)) continue;
            }
            filtered.add(ev);
        }

        boolean asc = "asc".equalsIgnoreCase(sortDir);
        filtered.sort((a, b) -> {
            int cmp = "threatScore".equals(sortBy)
                ? Integer.compare(a.getAnalysis().getThreatScore(), b.getAnalysis().getThreatScore())
                : a.getTimestamp().compareTo(b.getTimestamp());
            return asc ? cmp : -cmp;
        });

        int size = Math.max(1, Math.min(100, pageSize));
        int total = filtered.size();
        int totalPages = Math.max(1, (int) Math.ceil((double) total / size));
        int p = Math.max(1, Math.min(totalPages, page));
        int start = (p - 1) * size;
        int end = Math.min(total, start + size);

        return Map.of(
            "items", filtered.subList(start, end),
            "total", total,
            "page", p,
            "pageSize", size,
            "totalPages", totalPages
        );
    }

    public SecurityEventRecord getEventById(String id) {
        SecurityEventRecord byId = eventRepo.findById(id);
        if (byId != null) return byId;
        if (id == null || id.isBlank()) return null;
        return eventRepo.findAllDescending().stream()
            .filter(e -> id.equalsIgnoreCase(e.getEventCode()))
            .findFirst()
            .orElse(null);
    }

    public void attachAiBriefing(String eventId, String briefing) {
        eventRepo.updateAiBriefing(eventId, briefing);
    }

    public List<AlertRecord> listAlerts(String severity, Boolean resolved) {
        List<AlertRecord> list = alertRepo.findAllDescending();
        List<AlertRecord> filtered = new ArrayList<>();
        for (AlertRecord a : list) {
            if (severity != null && !"All".equals(severity) && !severity.isBlank() && !severity.equalsIgnoreCase(a.getSeverity())) continue;
            if (resolved != null && a.isResolved() != resolved) continue;
            filtered.add(a);
        }
        return filtered;
    }

    public AlertRecord createManualAlert(ManualAlertRequest req) {
        long nextSeq = 1001L + eventRepo.countAll();
        String code = "EG-" + nextSeq;
        AlertRecord alert = new AlertRecord();
        alert.setId("alt-" + UUID.randomUUID());
        alert.setEventId("manual");
        alert.setEventCode(code);
        alert.setDeviceId("EDGE-NODE-01");
        alert.setSource("MANUAL");
        alert.setTimestamp(Instant.now().toString());
        alert.setSeverity(req.getSeverity());
        alert.setThreatScore(req.getThreatScore());
        alert.setTitle(req.getTitle());
        alert.setMessage(req.getMessage());
        alert.setRecommendedResponse(req.getRecommendedResponse());
        alert.setSimulatedOutputs(new SimulatedOutputState(
            "Critical".equalsIgnoreCase(req.getSeverity()), true, "Critical".equalsIgnoreCase(req.getSeverity())
        ));
        this.simulatedOutputs = alert.getSimulatedOutputs();
        return alertRepo.save(alert);
    }

    public AlertRecord updateAlertStatus(String id, String action) {
        String now = Instant.now().toString();
        AlertRecord found = alertRepo.findById(id);
        if (found == null) return null;

        found.setRead(true);
        if ("acknowledge".equals(action)) {
            found.setAcknowledged(true);
            found.setAcknowledgedAt(now);
        } else if ("resolve".equals(action)) {
            found.setAcknowledged(true);
            if (found.getAcknowledgedAt() == null) found.setAcknowledgedAt(now);
            found.setResolved(true);
            found.setResolvedAt(now);
            found.setSimulatedOutputs(new SimulatedOutputState(false, false, false));
        }
        alertRepo.save(found);

        if (!"manual".equals(found.getEventId()) && !"read".equals(action)) {
            eventRepo.updateStatus(found.getEventId(), "resolve".equals(action) ? "Resolved" : "Acknowledged");
        }

        if ("resolve".equals(action)) {
            List<AlertRecord> active = listAlerts(null, false);
            if (active.stream().noneMatch(a -> "Critical".equalsIgnoreCase(a.getSeverity()))) {
                simulatedOutputs.setBuzzerActive(false);
                simulatedOutputs.setCriticalAlarmActive(false);
            }
            if (active.isEmpty()) {
                simulatedOutputs.setWarningLedActive(false);
            }
        }
        return found;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getDashboardSummary() {
        List<SecurityEventRecord> events = eventRepo.findAllDescending();
        List<AlertRecord> alerts = alertRepo.findAllDescending();
        List<SensorReadingPayload> readings = readingRepo.findRecentAscending(24);
        SystemSettings settings = getSettings();
        DatabaseStatusInfo dbStatus = getDatabaseStatus();

        long normalCount = events.stream().filter(e -> "Normal".equals(resolveOverallStatus(e))).count();
        long warningCount = events.stream().filter(e -> "Warning".equals(resolveOverallStatus(e))).count();
        long criticalCount = events.stream().filter(e -> "Critical".equals(resolveOverallStatus(e))).count();

        long safeCount = events.stream().filter(e -> "Safe".equals(e.getAnalysis().getClassification())).count();
        long lowRiskCount = events.stream().filter(e -> "Low Risk".equals(e.getAnalysis().getClassification())).count();
        long suspiciousCount = events.stream().filter(e -> "Suspicious".equals(e.getAnalysis().getClassification())).count();
        long criticalClassCount = events.stream().filter(e -> "Critical".equals(e.getAnalysis().getClassification())).count();

        List<AlertRecord> activeAlerts = alerts.stream().filter(a -> !a.isResolved()).toList();
        long unreadAlerts = alerts.stream().filter(a -> !a.isRead()).count();

        SecurityEventRecord latestEvent = events.isEmpty() ? null : events.get(0);
        SensorReadingPayload latestReading = readings.isEmpty() ? null : readings.get(readings.size() - 1);

        String overallStatus = latestEvent != null ? resolveOverallStatus(latestEvent) : "Normal";

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalReadings", events.size());
        kpis.put("totalEvents", events.size());
        kpis.put("normalReadings", normalCount);
        kpis.put("warningReadings", warningCount);
        kpis.put("criticalReadings", criticalCount);
        kpis.put("safeEvents", safeCount);
        kpis.put("lowRiskEvents", lowRiskCount);
        kpis.put("suspiciousEvents", suspiciousCount);
        kpis.put("criticalEvents", criticalClassCount);
        kpis.put("activeAlerts", activeAlerts.size());
        kpis.put("unreadAlerts", unreadAlerts);
        kpis.put("currentThreatScore", latestEvent != null ? latestEvent.getAnalysis().getThreatScore() : 0);
        kpis.put("currentClassification", latestEvent != null ? latestEvent.getAnalysis().getClassification() : "Safe");
        kpis.put("overallStatus", overallStatus);
        List<AccessAttemptRecord> accessAttempts = bioReportRepo.findAllAccessAttemptsDesc();
        List<FaceProfileRecord> faceProfiles = bioReportRepo.findAllFaceProfilesDesc();
        List<SecurityReportRecord> reports = bioReportRepo.findAllReportsDesc();
        kpis.put("totalAccessAttempts", accessAttempts.size());
        kpis.put("successfulAccessAttempts", accessAttempts.stream().filter(a -> "Access Granted".equals(a.getAccessDecision())).count());
        kpis.put("failedAccessAttempts", accessAttempts.stream().filter(a -> "Access Denied".equals(a.getAccessDecision())).count());
        kpis.put("manualVerificationRequiredAttempts", accessAttempts.stream().filter(a -> "Manual Verification Required".equals(a.getAccessDecision())).count());
        kpis.put("enrolledFaceProfiles", faceProfiles.stream().filter(p -> p.isActive() && p.isAuthorized()).count());
        kpis.put("totalSecurityReports", reports.size());

        List<Map<String, Object>> distribution = List.of(
            Map.of("name", "Normal", "value", normalCount, "color", "#10B981"),
            Map.of("name", "Warning", "value", warningCount, "color", "#F59E0B"),
            Map.of("name", "Critical", "value", criticalCount, "color", "#EF4444")
        );

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("HH:mm:ss").withZone(ZoneId.systemDefault());
        List<Map<String, Object>> timeline = new ArrayList<>();
        for (int i = 0; i < readings.size(); i++) {
            SensorReadingPayload r = readings.get(i);
            int score = events.stream()
                .filter(e -> e.getReading() != null && r.getId().equals(e.getReading().getId()))
                .mapToInt(e -> e.getAnalysis().getThreatScore())
                .findFirst().orElse(0);
            timeline.add(Map.of(
                "idx", i,
                "time", fmt.format(Instant.parse(r.getTimestamp())),
                "pir", r.getPir().getIntensity(),
                "acoustic", r.getAcoustic().getDecibels(),
                "vibration", r.getVibration().getIntensity(),
                "threatScore", score
            ));
        }

        List<Map<String, Object>> sensorComparison;
        if (readings.isEmpty()) {
            sensorComparison = List.of();
        } else {
            int n = readings.size();
            sensorComparison = List.of(
                Map.of("sensor", "PIR Motion (%)",
                    "avgIntensity", Math.round(readings.stream().mapToInt(r -> r.getPir().getIntensity()).sum() / (double) n),
                    "activations", readings.stream().filter(r -> r.getPir().isMotionDetected()).count(),
                    "reliability", Math.round(settings.getSensorReliability().getPir() * 100)),
                Map.of("sensor", "Acoustic (dB)",
                    "avgIntensity", Math.round(readings.stream().mapToDouble(r -> r.getAcoustic().getDecibels()).sum() / (double) n),
                    "activations", readings.stream().filter(r -> r.getAcoustic().isUnusualSound()).count(),
                    "reliability", Math.round(settings.getSensorReliability().getAcoustic() * 100)),
                Map.of("sensor", "Piezo Vibration (%)",
                    "avgIntensity", Math.round(readings.stream().mapToInt(r -> r.getVibration().getIntensity()).sum() / (double) n),
                    "activations", readings.stream().filter(r -> r.getVibration().isTamperingDetected()).count(),
                    "reliability", Math.round(settings.getSensorReliability().getVibration() * 100))
            );
        }

        Map<String, int[]> buckets = new LinkedHashMap<>();
        for (int i = events.size() - 1; i >= 0; i--) {
            SecurityEventRecord ev = events.get(i);
            var zdt = Instant.parse(ev.getTimestamp()).atZone(ZoneId.systemDefault());
            String label = String.format("%02d:%02d", zdt.getHour(), (zdt.getMinute() / 15) * 15);
            int[] b = buckets.computeIfAbsent(label, k -> new int[5]); // normal, warning, critical, sum, count
            String st = resolveOverallStatus(ev);
            if ("Normal".equals(st)) b[0]++;
            else if ("Warning".equals(st)) b[1]++;
            else b[2]++;
            b[3] += ev.getAnalysis().getThreatScore();
            b[4]++;
        }
        List<Map<String, Object>> trends = new ArrayList<>();
        buckets.forEach((k, v) -> trends.add(Map.of(
            "label", k, "normal", v[0], "warning", v[1], "critical", v[2],
            "avgScore", v[4] > 0 ? Math.round((double) v[3] / v[4]) : 0
        )));

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("kpis", kpis);
        summary.put("latestReading", latestReading);
        summary.put("latestEvent", latestEvent);
        summary.put("recentEvents", events.subList(0, Math.min(10, events.size())));
        summary.put("recentAlerts", alerts.subList(0, Math.min(8, alerts.size())));
        summary.put("recentAccessAttempts", accessAttempts.subList(0, Math.min(6, accessAttempts.size())));
        summary.put("recentReports", reports.subList(0, Math.min(6, reports.size())));
        summary.put("distribution", distribution);
        summary.put("timeline", timeline);
        summary.put("sensorComparison", sensorComparison);
        summary.put("trends", trends);
        summary.put("simulatedOutputs", simulatedOutputs);
        summary.put("dbStatus", dbStatus);
        summary.put("settings", settings);
        return summary;
    }

    @SuppressWarnings("unchecked")
    public Map<String, Object> getAnalytics(String dateFrom, String dateTo) {
        List<SecurityEventRecord> events = (List<SecurityEventRecord>) listEvents(null, "All", dateFrom, dateTo, "timestamp", "desc", 1, 500).get("items");
        SystemSettings settings = getSettings();

        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("HH:mm:ss").withZone(ZoneId.systemDefault());
        List<Map<String, Object>> scoreTrends = new ArrayList<>();
        for (int i = events.size() - 1; i >= 0; i--) {
            SecurityEventRecord ev = events.get(i);
            scoreTrends.add(Map.of(
                "time", fmt.format(Instant.parse(ev.getTimestamp())),
                "eventCode", ev.getEventCode(),
                "threatScore", ev.getAnalysis().getThreatScore(),
                "confidence", ev.getAnalysis().getConfidence(),
                "overallStatus", resolveOverallStatus(ev),
                "classification", ev.getAnalysis().getClassification()
            ));
        }

        List<Map<String, Object>> sensorActivationFrequency = events.isEmpty() ? List.of() : List.of(
            Map.of("sensor", "PIR Motion",
                "triggered", events.stream().filter(e -> e.getReading().getPir().isMotionDetected()).count(),
                "nominal", events.stream().filter(e -> !e.getReading().getPir().isMotionDetected()).count()),
            Map.of("sensor", "Acoustic",
                "triggered", events.stream().filter(e -> e.getReading().getAcoustic().isUnusualSound()).count(),
                "nominal", events.stream().filter(e -> !e.getReading().getAcoustic().isUnusualSound()).count()),
            Map.of("sensor", "Piezo Vibration",
                "triggered", events.stream().filter(e -> e.getReading().getVibration().isTamperingDetected()).count(),
                "nominal", events.stream().filter(e -> !e.getReading().getVibration().isTamperingDetected()).count())
        );

        List<Map<String, Object>> reliabilityComparison = events.isEmpty() ? List.of() : List.of(
            Map.of("sensor", "PIR Motion",
                "configuredReliability", Math.round(settings.getSensorReliability().getPir() * 100),
                "avgContribution", Math.round(events.stream().mapToInt(e -> e.getAnalysis().getContributions().get(0).getPercentageShare()).sum() / (double) events.size())),
            Map.of("sensor", "Acoustic",
                "configuredReliability", Math.round(settings.getSensorReliability().getAcoustic() * 100),
                "avgContribution", Math.round(events.stream().mapToInt(e -> e.getAnalysis().getContributions().get(1).getPercentageShare()).sum() / (double) events.size())),
            Map.of("sensor", "Piezo Vibration",
                "configuredReliability", Math.round(settings.getSensorReliability().getVibration() * 100),
                "avgContribution", Math.round(events.stream().mapToInt(e -> e.getAnalysis().getContributions().get(2).getPercentageShare()).sum() / (double) events.size()))
        );

        long normalCount = events.stream().filter(e -> "Normal".equals(resolveOverallStatus(e))).count();
        long warningCount = events.stream().filter(e -> "Warning".equals(resolveOverallStatus(e))).count();
        long criticalCount = events.stream().filter(e -> "Critical".equals(resolveOverallStatus(e))).count();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("evaluationNote", "Metrics are calculated strictly from actual manually submitted and persisted records in MongoDB Atlas (edgeguard).");
        out.put("totalAnalyzedEvents", events.size());
        out.put("statusSummary", Map.of(
            "normal", normalCount,
            "warning", warningCount,
            "critical", criticalCount
        ));
        out.put("severitySummary", Map.of(
            "safe", events.stream().filter(e -> "Safe".equals(e.getAnalysis().getClassification())).count(),
            "lowRisk", events.stream().filter(e -> "Low Risk".equals(e.getAnalysis().getClassification())).count(),
            "suspicious", events.stream().filter(e -> "Suspicious".equals(e.getAnalysis().getClassification())).count(),
            "critical", events.stream().filter(e -> "Critical".equals(e.getAnalysis().getClassification())).count()
        ));
        out.put("dampedFalseAlarmCount", events.stream().filter(e -> e.getAnalysis().isFalseAlarmDamped()).count());
        List<AccessAttemptRecord> allAttempts = bioReportRepo.findAllAccessAttemptsDesc();
        List<FaceProfileRecord> allProfiles = bioReportRepo.findAllFaceProfilesDesc();
        out.put("accessStats", Map.of(
            "totalAttempts", allAttempts.size(),
            "granted", allAttempts.stream().filter(a -> "Access Granted".equals(a.getAccessDecision())).count(),
            "denied", allAttempts.stream().filter(a -> "Access Denied".equals(a.getAccessDecision())).count(),
            "manualRequired", allAttempts.stream().filter(a -> "Manual Verification Required".equals(a.getAccessDecision())).count(),
            "livenessPassed", allAttempts.stream().filter(a -> "Passed".equals(a.getLivenessStatus())).count(),
            "livenessFailed", allAttempts.stream().filter(a -> "Failed".equals(a.getLivenessStatus())).count(),
            "livenessUndetermined", allAttempts.stream().filter(a -> "Unable to determine".equals(a.getLivenessStatus())).count(),
            "enrolledProfiles", allProfiles.stream().filter(p -> p.isActive() && p.isAuthorized()).count()
        ));
        out.put("scoreTrends", scoreTrends);
        out.put("sensorActivationFrequency", sensorActivationFrequency);
        out.put("reliabilityComparison", reliabilityComparison);
        return out;
    }

    @SuppressWarnings("unchecked")
    public String exportEventsCsv(String search, String severity, String dateFrom, String dateTo) {
        List<SecurityEventRecord> items = (List<SecurityEventRecord>) listEvents(search, severity, dateFrom, dateTo, "timestamp", "desc", 1, 1000).get("items");
        StringBuilder sb = new StringBuilder();
        sb.append("Event Code,Timestamp,Device ID,Source,Overall Status,PIR Intensity (%),Acoustic (dB),Vibration (%),Threat Score,Fusion Classification,Confidence (%),Status,Explanation\n");
        for (SecurityEventRecord ev : items) {
            sb.append(csv(ev.getEventCode())).append(',')
              .append(csv(ev.getTimestamp())).append(',')
              .append(csv(safeStr(ev.getDeviceId()))).append(',')
              .append(csv(ev.getSource())).append(',')
              .append(csv(resolveOverallStatus(ev))).append(',')
              .append(ev.getReading().getPir().getIntensity()).append(',')
              .append(ev.getReading().getAcoustic().getDecibels()).append(',')
              .append(ev.getReading().getVibration().getIntensity()).append(',')
              .append(ev.getAnalysis().getThreatScore()).append(',')
              .append(csv(ev.getAnalysis().getClassification())).append(',')
              .append(ev.getAnalysis().getConfidence()).append(',')
              .append(csv(ev.getStatus())).append(',')
              .append(csv(ev.getAnalysis().getExplanation())).append('\n');
        }
        return sb.toString();
    }

    @SuppressWarnings("unchecked")
    public String exportConsolidatedCsv(String dateFrom, String dateTo) {
        Map<String, Object> analytics = getAnalytics(dateFrom, dateTo);
        List<SecurityEventRecord> items = (List<SecurityEventRecord>) listEvents(null, "All", dateFrom, dateTo, "timestamp", "desc", 1, 1000).get("items");
        SystemSettings settings = getSettings();

        String rangeLabel = ((dateFrom != null && !dateFrom.isBlank()) || (dateTo != null && !dateTo.isBlank()))
            ? ((dateFrom != null && !dateFrom.isBlank() ? dateFrom : "Start") + " to " + (dateTo != null && !dateTo.isBlank() ? dateTo : "Present"))
            : "All Recorded Dates";

        Map<String, Object> statusSummary = (Map<String, Object>) analytics.get("statusSummary");
        Map<String, Object> severitySummary = (Map<String, Object>) analytics.get("severitySummary");
        List<Map<String, Object>> activations = (List<Map<String, Object>>) analytics.get("sensorActivationFrequency");
        List<Map<String, Object>> reliabilities = (List<Map<String, Object>>) analytics.get("reliabilityComparison");

        StringBuilder sb = new StringBuilder();
        sb.append("[CONSOLIDATED ANALYTICS SUMMARY]\n");
        sb.append("Metric,Value,Details\n");
        sb.append("Generated At,").append(csv(Instant.now().toString())).append(',').append(csv("EdgeGuard AI Consolidated Analytics Export")).append('\n');
        sb.append("Filter Range,").append(csv(rangeLabel)).append(',').append(csv("Persisted records matching selected date window")).append('\n');
        sb.append("Total Analyzed Submissions,").append(analytics.get("totalAnalyzedEvents")).append(',').append(csv("Real-time sensor submissions in MongoDB (edgeguard)")).append('\n');
        sb.append("Normal Submissions,").append(statusSummary.get("normal")).append(',').append(csv("Fusion Safe: " + severitySummary.get("safe") + " | Low Risk: " + severitySummary.get("lowRisk"))).append('\n');
        sb.append("Warning Submissions,").append(statusSummary.get("warning")).append(',').append(csv("Fusion Suspicious: " + severitySummary.get("suspicious"))).append('\n');
        sb.append("Critical Submissions,").append(statusSummary.get("critical")).append(',').append(csv("Fusion Critical: " + severitySummary.get("critical"))).append('\n');
        sb.append("Damped Single-Sensor Spikes,").append(analytics.get("dampedFalseAlarmCount")).append(',').append(csv("Single-channel anomalies suppressed from escalation")).append("\n\n");

        sb.append("[SENSOR MODALITY SUMMARY]\n");
        sb.append("Sensor Modality,Warning / Critical Triggers,Normal Readings,Configured Reliability (%),Average Fusion Contribution (%)\n");
        if (activations.isEmpty()) {
            sb.append("PIR Motion,0,0,").append(Math.round(settings.getSensorReliability().getPir() * 100)).append(",0\n");
            sb.append("Acoustic,0,0,").append(Math.round(settings.getSensorReliability().getAcoustic() * 100)).append(",0\n");
            sb.append("Piezo Vibration,0,0,").append(Math.round(settings.getSensorReliability().getVibration() * 100)).append(",0\n");
        } else {
            for (int i = 0; i < activations.size(); i++) {
                Map<String, Object> act = activations.get(i);
                Map<String, Object> rel = i < reliabilities.size() ? reliabilities.get(i) : Map.of("configuredReliability", 0, "avgContribution", 0);
                sb.append(csv(String.valueOf(act.get("sensor")))).append(',')
                  .append(act.get("triggered")).append(',')
                  .append(act.get("nominal")).append(',')
                  .append(rel.get("configuredReliability")).append(',')
                  .append(rel.get("avgContribution")).append('\n');
            }
        }

        sb.append("\n[ALL PERSISTED SENSOR SUBMISSIONS & EVENTS]\n");
        sb.append("Event Code,Submission ID,Timestamp,Device ID,Zone,Source,Overall Status,Fusion Classification,Threat Score,Confidence (%),PIR Intensity (%),PIR Health,Acoustic (dB),Acoustic Health,Vibration (%),Vibration Health,Record Status,Analysis Explanation,Recommended Action\n");
        for (SecurityEventRecord ev : items) {
            sb.append(csv(ev.getEventCode())).append(',')
              .append(csv(safeStr(ev.getSubmissionId()))).append(',')
              .append(csv(ev.getTimestamp())).append(',')
              .append(csv(safeStr(ev.getDeviceId()))).append(',')
              .append(csv(safeStr(ev.getReading().getZone()))).append(',')
              .append(csv(ev.getSource())).append(',')
              .append(csv(resolveOverallStatus(ev))).append(',')
              .append(csv(ev.getAnalysis().getClassification())).append(',')
              .append(ev.getAnalysis().getThreatScore()).append(',')
              .append(ev.getAnalysis().getConfidence()).append(',')
              .append(ev.getReading().getPir().getIntensity()).append(',')
              .append(csv(ev.getReading().getPir().getStatus())).append(',')
              .append(ev.getReading().getAcoustic().getDecibels()).append(',')
              .append(csv(ev.getReading().getAcoustic().getStatus())).append(',')
              .append(ev.getReading().getVibration().getIntensity()).append(',')
              .append(csv(ev.getReading().getVibration().getStatus())).append(',')
              .append(csv(ev.getStatus())).append(',')
              .append(csv(ev.getAnalysis().getExplanation())).append(',')
              .append(csv(ev.getAnalysis().getRecommendedAction())).append('\n');
        }
        return sb.toString();
    }

    private String resolveOverallStatus(SecurityEventRecord ev) {
        if (ev.getOverallStatus() != null && !ev.getOverallStatus().isBlank()) return ev.getOverallStatus();
        if (ev.getAnalysis() != null && ev.getAnalysis().getOverallStatus() != null && !ev.getAnalysis().getOverallStatus().isBlank()) {
            return ev.getAnalysis().getOverallStatus();
        }
        String cls = ev.getAnalysis() != null ? ev.getAnalysis().getClassification() : "Safe";
        if ("Critical".equals(cls)) return "Critical";
        if ("Suspicious".equals(cls) || "Low Risk".equals(cls)) return "Warning";
        return "Normal";
    }

    private String normalizeChannelStatus(String s) {
        if (s == null || s.isBlank()) return "online";
        String lower = s.trim().toLowerCase(Locale.ROOT);
        if ("degraded".equals(lower) || "offline".equals(lower)) return lower;
        return "online";
    }

    private String safeStr(String s) {
        return s == null ? "" : s;
    }

    private String csv(String s) {
        if (s == null) return "\"\"";
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }
}
