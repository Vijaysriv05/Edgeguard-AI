package com.edgeguard.controller;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.dto.RequestDtos.*;
import com.edgeguard.model.AlertAndSettingsModels.AlertRecord;
import com.edgeguard.model.AlertAndSettingsModels.DatabaseStatusInfo;
import com.edgeguard.model.AlertAndSettingsModels.SystemSettings;
import com.edgeguard.model.SecurityEventModels.SecurityEventRecord;
import com.edgeguard.service.*;
import com.edgeguard.websocket.TelemetryWebSocketHandler;
import jakarta.validation.Valid;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.lang.management.ManagementFactory;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.nio.file.*;
import java.time.Instant;
import java.util.*;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

@RestController
@RequestMapping("/api")
public class EdgeGuardController {

    private final DataStoreService dataStore;
    private final SensorReadingService sensorReadingService;
    private final MultimodalFusionService fusionService;
    private final GeminiExplainerService geminiService;
    private final MongoConnectionManager mongoManager;
    private final TelemetryWebSocketHandler wsHandler;
    private final BiometricAccessService biometricService;

    @Value("${edgeguard.gemini.api-key:}")
    private String geminiApiKey;

    @Value("${PUBLIC_URL:}")
    private String publicUrl;

    public EdgeGuardController(
        DataStoreService dataStore,
        SensorReadingService sensorReadingService,
        MultimodalFusionService fusionService,
        GeminiExplainerService geminiService,
        MongoConnectionManager mongoManager,
        TelemetryWebSocketHandler wsHandler,
        BiometricAccessService biometricService
    ) {
        this.dataStore = dataStore;
        this.sensorReadingService = sensorReadingService;
        this.fusionService = fusionService;
        this.geminiService = geminiService;
        this.mongoManager = mongoManager;
        this.wsHandler = wsHandler;
        this.biometricService = biometricService;
    }

    // 1. System Health
    @GetMapping("/health")
    public Map<String, Object> health() {
        long uptimeSec = ManagementFactory.getRuntimeMXBean().getUptime() / 1000L;
        return Map.of(
            "status", "ok",
            "service", "EdgeGuard AI Java Spring Boot Backend",
            "uptimeSeconds", uptimeSec,
            "timestamp", Instant.now().toString(),
            "wsClients", wsHandler.getClientCount(),
            "inputMode", "MANUAL",
            "geminiConfigured", geminiApiKey != null && !geminiApiKey.isBlank(),
            "dbStatus", dataStore.getDatabaseStatus()
        );
    }

    @GetMapping("/network/info")
    public Map<String, Object> networkInfo(@RequestParam(defaultValue = "3000") int frontendPort) {
        List<String> preferred = new ArrayList<>();
        List<String> fallback = new ArrayList<>();
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface iface = ifaces.nextElement();
                if (!iface.isUp() || iface.isLoopback() || iface.isVirtual()) continue;
                String name = (iface.getDisplayName() + " " + iface.getName()).toLowerCase(Locale.ROOT);
                boolean isVirtualName = name.contains("virtual") || name.contains("vbox")
                    || name.contains("vmware") || name.contains("hyper-v")
                    || name.contains("wsl") || name.contains("docker") || name.contains("vethernet");
                boolean isWifi = name.contains("wi-fi") || name.contains("wifi")
                    || name.contains("wlan") || name.contains("wireless");

                Enumeration<InetAddress> addrs = iface.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress() && !addr.isLinkLocalAddress() && addr.isSiteLocalAddress()) {
                        String ip = addr.getHostAddress();
                        if (ip.startsWith("169.254.")) continue;
                        if (!isVirtualName && isWifi) {
                            preferred.add(0, ip);
                        } else if (!isVirtualName) {
                            preferred.add(ip);
                        } else {
                            fallback.add(ip);
                        }
                    }
                }
            }
        } catch (Exception ignored) {}

        LinkedHashSet<String> allIps = new LinkedHashSet<>(preferred);
        allIps.addAll(fallback);
        List<String> lanIps = new ArrayList<>(allIps);
        List<String> lanUrls = new ArrayList<>();
        String cleanPublic = publicUrl == null ? "" : publicUrl.trim().replaceAll("/+$", "");
        if (!cleanPublic.isEmpty()) {
            lanUrls.add(cleanPublic);
        }
        for (String ip : lanIps) {
            lanUrls.add("http://" + ip + ":" + frontendPort);
        }
        String recommendedOrigin = lanUrls.isEmpty() ? null : lanUrls.get(0);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("port", frontendPort);
        res.put("lanIps", lanIps);
        res.put("lanUrls", lanUrls);
        res.put("recommendedOrigin", recommendedOrigin);
        return res;
    }

    // 2. Database Connectivity
    @GetMapping("/db/status")
    public DatabaseStatusInfo dbStatus() {
        return dataStore.getDatabaseStatus();
    }

    @PostMapping("/db/reconnect")
    public DatabaseStatusInfo dbReconnect() {
        mongoManager.connect();
        DatabaseStatusInfo status = dataStore.getDatabaseStatus();
        wsHandler.broadcast("db:status", status);
        return status;
    }

    // 3. Dashboard Summary
    @GetMapping("/dashboard/summary")
    public Map<String, Object> dashboardSummary() {
        return dataStore.getDashboardSummary();
    }

    // 4. Deterministic Fusion Analysis (without generating fake telemetry)
    @PostMapping("/fusion/analyze")
    public ResponseEntity<Map<String, Object>> analyzeFusion(@Valid @RequestBody ManualSensorReadingRequest request) {
        Map<String, Object> result = sensorReadingService.submitManualReading(request, "MANUAL");
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping("/fusion/explain-ai")
    public ResponseEntity<?> explainAi(@RequestBody Map<String, String> body) {
        String eventId = body.getOrDefault("eventId", "");
        if (eventId.isBlank()) {
            return ResponseEntity.badRequest().body(Map.of("error", "eventId is required"));
        }
        SecurityEventRecord ev = dataStore.getEventById(eventId);
        if (ev == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Security event not found"));
        }
        Map<String, Object> aiRes = geminiService.explainEvent(ev);
        if (Boolean.TRUE.equals(aiRes.get("available"))) {
            dataStore.attachAiBriefing(ev.getId(), String.valueOf(aiRes.get("briefing")));
        }
        return ResponseEntity.ok(aiRes);
    }

    // 5. Security Events (Persisted Records)
    @GetMapping("/events")
    public Map<String, Object> listEvents(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) String severity,
        @RequestParam(required = false) String dateFrom,
        @RequestParam(required = false) String dateTo,
        @RequestParam(defaultValue = "timestamp") String sortBy,
        @RequestParam(defaultValue = "desc") String sortDir,
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "15") int pageSize
    ) {
        return dataStore.listEvents(search, severity, dateFrom, dateTo, sortBy, sortDir, page, pageSize);
    }

    @GetMapping("/events/export/csv")
    public ResponseEntity<String> exportCsv(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) String severity,
        @RequestParam(required = false) String dateFrom,
        @RequestParam(required = false) String dateTo
    ) {
        String csv = dataStore.exportEventsCsv(search, severity, dateFrom, dateTo);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"edgeguard-sensor-history.csv\"")
            .contentType(MediaType.parseMediaType("text/csv; charset=utf-8"))
            .body(csv);
    }

    @GetMapping("/events/{id}")
    public ResponseEntity<?> getEvent(@PathVariable String id) {
        SecurityEventRecord ev = dataStore.getEventById(id);
        if (ev == null) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Event not found"));
        }
        return ResponseEntity.ok(ev);
    }

    @PostMapping("/events")
    public ResponseEntity<Map<String, Object>> createEvent(@Valid @RequestBody ManualSensorReadingRequest request) {
        Map<String, Object> result = sensorReadingService.submitManualReading(request, "MANUAL");
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    // 6. Alert Management
    @GetMapping("/alerts")
    public Map<String, Object> listAlerts(
        @RequestParam(required = false) String severity,
        @RequestParam(required = false) Boolean resolved
    ) {
        return Map.of(
            "alerts", dataStore.listAlerts(severity, resolved),
            "simulatedOutputs", dataStore.getSimulatedOutputs()
        );
    }

    @PostMapping("/alerts")
    public ResponseEntity<AlertRecord> createManualAlert(@Valid @RequestBody ManualAlertRequest req) {
        AlertRecord alert = dataStore.createManualAlert(req);
        wsHandler.broadcast("alert:created", Map.of("alert", alert, "simulatedOutputs", dataStore.getSimulatedOutputs()));
        return ResponseEntity.status(HttpStatus.CREATED).body(alert);
    }

    @PatchMapping("/alerts/{id}/acknowledge")
    public ResponseEntity<?> acknowledgeAlert(@PathVariable String id) {
        AlertRecord updated = dataStore.updateAlertStatus(id, "acknowledge");
        if (updated == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Alert not found"));
        wsHandler.broadcast("alert:updated", Map.of("alert", updated, "simulatedOutputs", dataStore.getSimulatedOutputs()));
        return ResponseEntity.ok(updated);
    }

    @PatchMapping("/alerts/{id}/resolve")
    public ResponseEntity<?> resolveAlert(@PathVariable String id) {
        AlertRecord updated = dataStore.updateAlertStatus(id, "resolve");
        if (updated == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Alert not found"));
        wsHandler.broadcast("alert:updated", Map.of("alert", updated, "simulatedOutputs", dataStore.getSimulatedOutputs()));
        return ResponseEntity.ok(updated);
    }

    @PatchMapping("/alerts/{id}/read")
    public ResponseEntity<?> markRead(@PathVariable String id) {
        AlertRecord updated = dataStore.updateAlertStatus(id, "read");
        if (updated == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Alert not found"));
        wsHandler.broadcast("alert:updated", Map.of("alert", updated, "simulatedOutputs", dataStore.getSimulatedOutputs()));
        return ResponseEntity.ok(updated);
    }

    @PostMapping("/alerts/silence-outputs")
    public Map<String, Object> silenceOutputs() {
        var outputs = dataStore.silenceOutputs();
        wsHandler.broadcast("outputs:silenced", outputs);
        return Map.of("simulatedOutputs", outputs);
    }

    // 7. Analytics
    @GetMapping("/analytics")
    public Map<String, Object> analytics(
        @RequestParam(required = false) String dateFrom,
        @RequestParam(required = false) String dateTo
    ) {
        return dataStore.getAnalytics(dateFrom, dateTo);
    }

    @GetMapping("/analytics/export/csv")
    public ResponseEntity<String> exportConsolidatedAnalyticsCsv(
        @RequestParam(required = false) String dateFrom,
        @RequestParam(required = false) String dateTo
    ) {
        String csv = dataStore.exportConsolidatedCsv(dateFrom, dateTo);
        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"edgeguard-consolidated-report.csv\"")
            .contentType(MediaType.parseMediaType("text/csv; charset=utf-8"))
            .body(csv);
    }

    // 8. Configurable Thresholds & System Settings
    @GetMapping("/settings")
    public Map<String, Object> getSettings() {
        return Map.of("settings", dataStore.getSettings(), "dbStatus", dataStore.getDatabaseStatus());
    }

    @PutMapping("/settings")
    public ResponseEntity<?> updateSettings(@RequestBody SettingsPatchRequest patch) {
        if (patch.getThresholds() != null) {
            var t = patch.getThresholds();
            if (!(t.getSafeMax() < t.getLowRiskMax() && t.getLowRiskMax() < t.getSuspiciousMax())) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Fusion score thresholds must satisfy Safe Max < Low Risk Max < Suspicious Max"
                ));
            }
        }
        if (patch.getSensorThresholds() != null) {
            var st = patch.getSensorThresholds();
            if (st.getPirWarningMin() < 0 || st.getPirCriticalMin() > 100 || st.getPirWarningMin() >= st.getPirCriticalMin()) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "PIR Motion thresholds must satisfy 0 <= Warning Min < Critical Min <= 100%."
                ));
            }
            if (st.getAcousticWarningMin() < 0 || st.getAcousticCriticalMin() > 140 || st.getAcousticWarningMin() >= st.getAcousticCriticalMin()) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Acoustic thresholds must satisfy 0 <= Warning Min < Critical Min <= 140 dB."
                ));
            }
            if (st.getVibrationWarningMin() < 0 || st.getVibrationCriticalMin() > 100 || st.getVibrationWarningMin() >= st.getVibrationCriticalMin()) {
                return ResponseEntity.badRequest().body(Map.of(
                    "error", "Piezo Vibration thresholds must satisfy 0 <= Warning Min < Critical Min <= 100%."
                ));
            }
        }
        SystemSettings updated = dataStore.updateSettings(patch);
        wsHandler.broadcast("settings:updated", updated);
        return ResponseEntity.ok(Map.of("settings", updated));
    }

    // 9. Download Complete Project Source ZIP
    @GetMapping("/project/download-zip")
    public ResponseEntity<byte[]> downloadZip() throws IOException {
        Path root = Paths.get("").toAbsolutePath().normalize();
        if (root.getFileName() != null && "backend-spring-boot".equals(root.getFileName().toString())
            && Files.exists(root.getParent().resolve("package.json"))) {
            root = root.getParent();
        }

        Set<String> ignoredDirs = Set.of("node_modules", "dist", "target", ".git", ".aistudio");
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        final Path baseRoot = root;

        try (ZipOutputStream zos = new ZipOutputStream(baos)) {
            Files.walk(baseRoot)
                .filter(p -> !Files.isDirectory(p))
                .filter(p -> {
                    Path rel = baseRoot.relativize(p);
                    for (Path part : rel) {
                        if (ignoredDirs.contains(part.toString())) return false;
                    }
                    return !".env".equals(p.getFileName().toString());
                })
                .forEach(p -> {
                    try {
                        String entryName = baseRoot.relativize(p).toString().replace("\\", "/");
                        zos.putNextEntry(new ZipEntry(entryName));
                        Files.copy(p, zos);
                        zos.closeEntry();
                    } catch (IOException ignored) {}
                });
        }

        return ResponseEntity.ok()
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"edgeguard-ai-source.zip\"")
            .contentType(MediaType.APPLICATION_OCTET_STREAM)
            .body(baos.toByteArray());
    }

    // 10. Face Verification, Eye-Liveness & Security Reports
    @GetMapping("/face/profiles")
    public Map<String, Object> listFaceProfiles() {
        return biometricService.listFaceProfiles();
    }

    @PostMapping("/face/enroll")
    public ResponseEntity<Map<String, Object>> enrollFace(
        @Valid @RequestBody FaceEnrollRequest request,
        org.springframework.security.core.Authentication auth
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(biometricService.enrollFaceProfile(request, auth));
    }

    @PatchMapping("/face/profiles/{id}")
    public ResponseEntity<?> updateFaceProfile(@PathVariable String id, @RequestBody Map<String, Object> patch) {
        Map<String, Object> updated = biometricService.updateFaceProfile(id, patch);
        if (updated == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Enrolled face profile not found."));
        return ResponseEntity.ok(updated);
    }

    @DeleteMapping("/face/profiles/{id}")
    public ResponseEntity<?> deleteFaceProfile(@PathVariable String id) {
        if (!biometricService.deleteFaceProfile(id)) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Enrolled face profile not found."));
        }
        return ResponseEntity.ok(Map.of("deleted", true, "id", id));
    }

    @GetMapping("/liveness/history")
    public Map<String, Object> livenessHistory(@RequestParam(defaultValue = "50") int limit) {
        return biometricService.listLivenessHistory(limit);
    }

    @PostMapping("/liveness/record")
    public ResponseEntity<Map<String, Object>> recordLiveness(@RequestBody LivenessRecordRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(biometricService.recordLivenessCheck(request));
    }

    @PostMapping("/access/verify")
    public ResponseEntity<Map<String, Object>> verifyAccess(@RequestBody AccessVerifyRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(biometricService.verifyAccess(request));
    }

    @PostMapping("/access/verify-qr")
    public ResponseEntity<Map<String, Object>> verifyQrAccess(@RequestBody Map<String, String> body) {
        Map<String, Object> res = biometricService.verifyQrAccess(
            body.getOrDefault("rawPayload", ""),
            body.getOrDefault("securityZone", "Perimeter Entry Zone A")
        );
        boolean valid = Boolean.TRUE.equals(res.get("valid"));
        return ResponseEntity.status(valid ? HttpStatus.OK : HttpStatus.FORBIDDEN).body(res);
    }

    @GetMapping("/access/attempts")
    public Map<String, Object> listAccessAttempts(@RequestParam(defaultValue = "100") int limit) {
        return biometricService.listAccessAttempts(limit);
    }

    @GetMapping("/reports")
    public Map<String, Object> listReports(
        @RequestParam(required = false) String reportType,
        @RequestParam(required = false) String search
    ) {
        return biometricService.listReports(reportType, search);
    }

    @GetMapping("/reports/{id}")
    public ResponseEntity<?> getReport(@PathVariable String id) {
        var found = biometricService.getReportById(id);
        if (found == null) return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Security report not found."));
        return ResponseEntity.ok(found);
    }
}
