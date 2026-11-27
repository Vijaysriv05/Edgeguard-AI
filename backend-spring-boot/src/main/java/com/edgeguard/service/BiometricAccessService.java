package com.edgeguard.service;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.dto.RequestDtos.*;
import com.edgeguard.model.AlertAndSettingsModels.*;
import com.edgeguard.model.BiometricAndReportModels.*;
import com.edgeguard.model.QrModels.QrSessionRecord;
import com.edgeguard.model.SecurityEventModels.SecurityEventRecord;
import com.edgeguard.repository.AlertRepository;
import com.edgeguard.repository.BiometricAndReportRepository;
import com.edgeguard.websocket.TelemetryWebSocketHandler;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

@Service
public class BiometricAccessService {

    private final BiometricAndReportRepository repo;
    private final AlertRepository alertRepo;
    private final DataStoreService dataStore;
    private final MongoConnectionManager mongoManager;
    private final TelemetryWebSocketHandler wsHandler;

    public BiometricAccessService(
        BiometricAndReportRepository repo,
        AlertRepository alertRepo,
        DataStoreService dataStore,
        MongoConnectionManager mongoManager,
        TelemetryWebSocketHandler wsHandler
    ) {
        this.repo = repo;
        this.alertRepo = alertRepo;
        this.dataStore = dataStore;
        this.mongoManager = mongoManager;
        this.wsHandler = wsHandler;
    }

    public Map<String, Object> listFaceProfiles() {
        List<FaceProfileRecord> all = repo.findAllFaceProfilesDesc();
        List<Map<String, Object>> summaries = new ArrayList<>();
        for (FaceProfileRecord p : all) {
            summaries.add(toSummary(p));
        }
        return Map.of(
            "profiles", summaries,
            "privacyNotice", "Only 128-D numeric facial feature descriptors and consent metadata are stored. Raw photos/video frames are never persisted."
        );
    }

    public Map<String, Object> enrollFaceProfile(FaceEnrollRequest req, Authentication auth) {
        if (req.getUserId() == null || req.getUserId().trim().length() < 2) {
            throw new IllegalArgumentException("Authorized User ID is required (minimum 2 characters).");
        }
        if (req.getFullName() == null || req.getFullName().trim().length() < 2) {
            throw new IllegalArgumentException("Full Name is required (minimum 2 characters).");
        }
        if (!req.isConsentGiven()) {
            throw new IllegalArgumentException("Explicit biometric enrollment consent must be confirmed before storing a face descriptor.");
        }
        if (!isValidDescriptor(req.getDescriptor())) {
            throw new IllegalArgumentException("Valid 128-D facial feature descriptor is required. Capture a clear centered face first.");
        }

        String uid = req.getUserId().trim();
        for (FaceProfileRecord existing : repo.findAllFaceProfilesDesc()) {
            if (existing.getUserId() != null && existing.getUserId().equalsIgnoreCase(uid)) {
                throw new IllegalStateException("A face profile with User ID \"" + uid + "\" is already enrolled.");
            }
        }

        String now = Instant.now().toString();
        String role = ("Admin".equals(req.getRole()) || "Operator".equals(req.getRole())) ? req.getRole() : "Authorized User";

        FaceProfileRecord record = new FaceProfileRecord();
        record.setId("fp-" + UUID.randomUUID());
        record.setUserId(uid);
        record.setFullName(req.getFullName().trim());
        record.setRole(role);
        record.setDepartment(req.getDepartment() != null && !req.getDepartment().isBlank() ? req.getDepartment().trim() : "Security Operations");
        record.setAuthorized(req.isAuthorized());
        record.setConsentGiven(true);
        record.setConsentTimestamp(now);
        record.setEnrolledBy(auth != null ? auth.getName() : "operator");
        record.setEnrolledAt(now);
        record.setDescriptorLength(128);
        record.setActive(true);
        List<Double> rounded = new ArrayList<>(128);
        for (Double d : req.getDescriptor()) {
            rounded.add(Math.round(d * 1_000_000.0) / 1_000_000.0);
        }
        record.setDescriptor(rounded);

        repo.saveFaceProfile(record);
        return Map.of(
            "profile", toSummary(record),
            "message", "Enrolled numeric descriptor for " + record.getFullName() + " (" + record.getUserId() + ") with explicit consent."
        );
    }

    public Map<String, Object> updateFaceProfile(String id, Map<String, Object> patch) {
        FaceProfileRecord found = repo.findFaceProfileById(id);
        if (found == null) return null;
        if (patch.get("authorized") instanceof Boolean authVal) found.setAuthorized(authVal);
        if (patch.get("active") instanceof Boolean activeVal) found.setActive(activeVal);
        repo.saveFaceProfile(found);
        return Map.of("profile", toSummary(found));
    }

    public boolean deleteFaceProfile(String id) {
        return repo.deleteFaceProfileById(id);
    }

    public Map<String, Object> listLivenessHistory(int limit) {
        List<LivenessCheckRecord> all = repo.findAllLivenessChecksDesc();
        int safeLimit = Math.max(1, Math.min(200, limit));
        List<LivenessCheckRecord> slice = all.subList(0, Math.min(safeLimit, all.size()));
        return Map.of("items", slice, "total", slice.size());
    }

    public Map<String, Object> recordLivenessCheck(LivenessRecordRequest req) {
        SystemSettings settings = dataStore.getSettings();
        BiometricConfig bio = settings.getBiometrics() != null ? settings.getBiometrics() : new BiometricConfig();
        int reqBlinks = bio.getRequiredBlinks();
        String zone = (req.getSecurityZone() != null && !req.getSecurityZone().isBlank())
            ? req.getSecurityZone().trim() : "Perimeter Entry Zone A";
        String status = ("Passed".equals(req.getLivenessStatus()) || "Failed".equals(req.getLivenessStatus()))
            ? req.getLivenessStatus() : "Unable to determine";

        String explanation;
        if ("Passed".equals(status)) {
            explanation = "Observed " + req.getBlinkCount() + "/" + reqBlinks + " deliberate eye-blink EAR transition(s) within eye landmark geometry.";
        } else if ("Failed".equals(status)) {
            explanation = "Eye-liveness check failed (" + req.getBlinkCount() + "/" + reqBlinks + " blinks observed; possible static image or uncompleted challenge).";
        } else {
            explanation = "Unable to determine eye liveness due to camera permission denial, occlusion, or insufficient lighting.";
        }

        List<LivenessCheckRecord> existing = repo.findAllLivenessChecksDesc();
        LivenessCheckRecord record = new LivenessCheckRecord();
        record.setId("liv-" + UUID.randomUUID());
        record.setCheckCode("LIV-" + (3001 + existing.size()));
        record.setTimestamp(Instant.now().toString());
        record.setSecurityZone(zone);
        record.setFaceDetected(req.isFaceDetected());
        record.setEyeRegionDetected(req.isEyeRegionDetected());
        record.setBlinkCount(Math.max(0, Math.min(25, req.getBlinkCount())));
        record.setRequiredBlinks(reqBlinks);
        record.setAvgEarOpen(Math.round(Math.max(0.0, Math.min(1.0, req.getAvgEarOpen())) * 1000.0) / 1000.0);
        record.setMinEarBlink(Math.round(Math.max(0.0, Math.min(1.0, req.getMinEarBlink())) * 1000.0) / 1000.0);
        record.setLivenessStatus(status);
        record.setLightingScore(Math.max(0, Math.min(100, req.getLightingScore())));
        record.setExplanation(explanation);

        repo.saveLivenessCheck(record);

        AlertRecord alert = null;
        if ("Failed".equals(status)) {
            alert = new AlertRecord();
            alert.setId("alt-" + UUID.randomUUID());
            alert.setEventId("acc-" + record.getId());
            alert.setEventCode(record.getCheckCode());
            alert.setDeviceId("BIOMETRIC-CAM-01");
            alert.setZone(zone);
            alert.setCategory("LIVENESS_CHECK");
            alert.setSource("EYE_LIVENESS");
            alert.setTimestamp(record.getTimestamp());
            alert.setSeverity("Warning");
            alert.setThreatScore(68);
            alert.setTitle("Eye-Liveness Verification Failed (" + record.getCheckCode() + " · " + zone + ")");
            alert.setMessage(explanation);
            alert.setRecommendedResponse("Require fresh live camera blink challenge or fallback QR / Manual Security Verification.");
            alert.setSimulatedOutputs(new SimulatedOutputState(false, true, false));
            alertRepo.save(alert);
            wsHandler.broadcast("alert:created", Map.of("alert", alert, "simulatedOutputs", dataStore.getSimulatedOutputs()));
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("record", record);
        out.put("alert", alert);
        return out;
    }

    public Map<String, Object> verifyAccess(AccessVerifyRequest req) {
        SystemSettings settings = dataStore.getSettings();
        BiometricConfig bio = settings.getBiometrics() != null ? settings.getBiometrics() : new BiometricConfig();
        int thresholdUsed = bio.getFaceSimilarityThreshold();
        int requiredBlinks = req.getRequiredBlinks() != null ? Math.max(1, Math.min(5, req.getRequiredBlinks())) : bio.getRequiredBlinks();
        String zone = (req.getSecurityZone() != null && !req.getSecurityZone().isBlank())
            ? req.getSecurityZone().trim() : "Perimeter Entry Zone A";
        String camPerm = "DENIED".equalsIgnoreCase(req.getCameraPermission()) ? "DENIED" : "GRANTED";
        boolean faceDetected = req.isFaceDetected();
        int faceCount = Math.max(0, Math.min(10, req.getFaceCount()));
        String imgQuality = req.getImageQuality() != null ? req.getImageQuality() : "GOOD";
        int lightingScore = Math.max(0, Math.min(100, req.getLightingScore()));
        int blinkCount = Math.max(0, Math.min(25, req.getBlinkCount()));
        String livenessStatus = ("Passed".equals(req.getLivenessStatus()) || "Failed".equals(req.getLivenessStatus()))
            ? req.getLivenessStatus() : "Unable to determine";

        List<AccessAttemptRecord> existingAttempts = repo.findAllAccessAttemptsDesc();
        String attemptCode = "ACC-" + (2001 + existingAttempts.size());
        String nowIso = Instant.now().toString();

        String matchedUserId = null;
        String matchedUserName = null;
        int similarityScore = 0;
        Double euclideanDist = null;
        String faceOutcome;
        String accessDecision;
        String explanation;
        String recommendedAction;

        if ("DENIED".equals(camPerm) || "UNAVAILABLE".equals(imgQuality)) {
            faceOutcome = "Manual verification required";
            livenessStatus = "Unable to determine";
            accessDecision = "Manual Verification Required";
            explanation = "Camera permission was denied or video stream unavailable. Automated biometric verification cannot proceed.";
            recommendedAction = "Complete Manual Verification or authenticate via QR Access Control.";
        } else if (!faceDetected || faceCount == 0) {
            faceOutcome = "Face not detected";
            if ("Passed".equals(livenessStatus)) livenessStatus = "Unable to determine";
            accessDecision = "Access Denied";
            explanation = "No face was detected inside the verification frame. Access cannot be granted without a valid live face.";
            recommendedAction = "Center one face inside the frame under balanced front lighting and retry.";
        } else if (faceCount > 1) {
            faceOutcome = "Insufficient image quality";
            livenessStatus = "Unable to determine";
            accessDecision = "Manual Verification Required";
            explanation = "Multiple faces (" + faceCount + ") detected in frame. Single-subject isolation is required for access control.";
            recommendedAction = "Ensure only the requesting user stands in front of the camera and retry.";
        } else if ("POOR_LIGHTING".equals(imgQuality) || "PARTIAL_FACE".equals(imgQuality) || lightingScore < 20) {
            faceOutcome = "Insufficient image quality";
            livenessStatus = "Unable to determine";
            accessDecision = "Manual Verification Required";
            explanation = ("POOR_LIGHTING".equals(imgQuality) || lightingScore < 20)
                ? "Insufficient frame illumination (lighting score " + lightingScore + "/100). Face and eye landmarks are unreliable."
                : "Partial or obscured face detected inside verification boundary.";
            recommendedAction = "Improve front lighting / align full face in frame, or use QR Fallback Verification.";
        } else if (!isValidDescriptor(req.getDescriptor())) {
            faceOutcome = "Verification failed";
            accessDecision = "Manual Verification Required";
            explanation = "Could not extract a valid 128-D face feature vector from the live frame.";
            recommendedAction = "Retry camera capture or route through Manual / QR verification.";
        } else {
            List<FaceProfileRecord> activeProfiles = repo.findAllFaceProfilesDesc().stream()
                .filter(FaceProfileRecord::isActive)
                .toList();
            if (activeProfiles.isEmpty()) {
                faceOutcome = "Unknown user";
                accessDecision = "Access Denied";
                explanation = "No enrolled authorized face profiles exist in MongoDB. Identity cannot be verified.";
                recommendedAction = "Enroll an authorized face profile with explicit consent or use QR Access Control.";
            } else {
                FaceProfileRecord best = null;
                double bestDist = 99.0;
                for (FaceProfileRecord prof : activeProfiles) {
                    if (!isValidDescriptor(prof.getDescriptor())) continue;
                    double d = euclideanDistance(req.getDescriptor(), prof.getDescriptor());
                    if (d < bestDist) {
                        bestDist = d;
                        best = prof;
                    }
                }
                euclideanDist = Math.round(bestDist * 1000.0) / 1000.0;
                similarityScore = Math.max(0, Math.min(100, (int) Math.round((1.0 - bestDist / 1.15) * 100.0)));

                if (best == null || similarityScore < thresholdUsed) {
                    faceOutcome = "Unknown user";
                    accessDecision = "Access Denied";
                    explanation = "Unknown user: highest descriptor similarity (" + similarityScore + "%) is below configured threshold (" + thresholdUsed + "%).";
                    recommendedAction = "Deny perimeter entry; require operator verification or authorized QR token.";
                } else if (!best.isAuthorized()) {
                    matchedUserId = best.getUserId();
                    matchedUserName = best.getFullName();
                    faceOutcome = "Verification failed";
                    accessDecision = "Access Denied";
                    explanation = "Matched profile " + best.getFullName() + " (" + best.getUserId() + ") is currently revoked / unauthorized.";
                    recommendedAction = "Do not grant access; confirm authorization status with security administrator.";
                } else {
                    matchedUserId = best.getUserId();
                    matchedUserName = best.getFullName();
                    faceOutcome = "Authorized user verified";
                    if ("Passed".equals(livenessStatus)) {
                        accessDecision = "Access Granted";
                        explanation = "Authorized user " + best.getFullName() + " (" + best.getUserId() + ") verified (" + similarityScore + "% >= " + thresholdUsed + "%) with Passed eye-blink liveness (" + blinkCount + "/" + requiredBlinks + " blinks).";
                        recommendedAction = "Log entry event and permit zone access.";
                    } else if ("Failed".equals(livenessStatus)) {
                        accessDecision = "Access Denied";
                        explanation = "Face matched " + best.getFullName() + " (" + similarityScore + "%), but Eye-Liveness Verification FAILED. Face recognition alone never grants access.";
                        recommendedAction = "Reject attempt as possible static-photo replay and trigger security review.";
                    } else {
                        accessDecision = "Manual Verification Required";
                        explanation = "Face matched " + best.getFullName() + " (" + similarityScore + "%), but eye-liveness state could not be determined (" + blinkCount + "/" + requiredBlinks + " blinks).";
                        recommendedAction = "Complete blink challenge or authenticate via QR Access Control.";
                    }
                }
            }
        }

        AccessAttemptRecord attempt = new AccessAttemptRecord();
        attempt.setId("acc-" + UUID.randomUUID());
        attempt.setAttemptCode(attemptCode);
        attempt.setTimestamp(nowIso);
        attempt.setSecurityZone(zone);
        attempt.setVerificationMethod("FACE_LIVENESS");
        attempt.setCameraPermission(camPerm);
        attempt.setFaceDetected(faceDetected);
        attempt.setFaceCount(faceCount);
        attempt.setImageQuality(imgQuality);
        attempt.setLightingScore(lightingScore);
        attempt.setMatchedUserId(matchedUserId);
        attempt.setMatchedUserName(matchedUserName);
        attempt.setSimilarityScore(similarityScore);
        attempt.setEuclideanDistance(euclideanDist);
        attempt.setThresholdUsed(thresholdUsed);
        attempt.setFaceOutcome(faceOutcome);
        attempt.setEyeRegionDetected(req.isEyeRegionDetected());
        attempt.setBlinkCount(blinkCount);
        attempt.setRequiredBlinks(requiredBlinks);
        attempt.setLivenessStatus(livenessStatus);
        attempt.setAccessDecision(accessDecision);
        attempt.setExplanation(explanation);
        attempt.setRecommendedAction(recommendedAction);
        repo.saveAccessAttempt(attempt);

        SecurityReportRecord report = buildAndSaveAccessReport(attempt);

        AlertRecord alert = null;
        if ("Access Denied".equals(accessDecision)) {
            boolean isLivenessFail = "Failed".equals(livenessStatus);
            long tenMinAgo = Instant.now().toEpochMilli() - 600_000L;
            long recentDenied = existingAttempts.stream()
                .filter(a -> "Access Denied".equals(a.getAccessDecision()) && Instant.parse(a.getTimestamp()).toEpochMilli() >= tenMinAgo)
                .count() + 1;
            boolean isRepeated = recentDenied >= bio.getMaxFailedAttemptsWindow();

            alert = new AlertRecord();
            alert.setId("alt-" + UUID.randomUUID());
            alert.setEventId("acc-" + attempt.getId());
            alert.setEventCode(attemptCode);
            alert.setDeviceId("BIOMETRIC-GATE-01");
            alert.setZone(zone);
            alert.setCategory(isRepeated ? "REPEATED_ACCESS_FAILURE" : (isLivenessFail ? "LIVENESS_CHECK" : "FACE_VERIFICATION"));
            alert.setSource("BIOMETRIC_ACCESS");
            alert.setTimestamp(nowIso);
            alert.setSeverity(isRepeated ? "Critical" : "Warning");
            alert.setThreatScore(isRepeated ? 88 : (isLivenessFail ? 70 : 62));
            alert.setTitle(isRepeated
                ? "Repeated Failed Access Attempts (" + recentDenied + " in 10m · " + zone + ")"
                : (isLivenessFail
                    ? "Liveness Verification Failed (" + attemptCode + " · " + zone + ")"
                    : "Face Verification Access Denied (" + attemptCode + " · " + faceOutcome + ")"));
            alert.setMessage(explanation);
            alert.setRecommendedResponse(recommendedAction);
            alert.setSimulatedOutputs(new SimulatedOutputState(
                isRepeated && settings.getAlerts().isBuzzerSimulationEnabled(),
                settings.getAlerts().isLedSimulationEnabled(),
                isRepeated
            ));
            alertRepo.save(alert);
            wsHandler.broadcast("alert:created", Map.of("alert", alert, "simulatedOutputs", dataStore.getSimulatedOutputs()));
        }

        wsHandler.broadcast("access:recorded", attempt);
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("attempt", attempt);
        out.put("report", report);
        out.put("alert", alert);
        return out;
    }

    public Map<String, Object> verifyQrAccess(String rawPayload, String securityZone) {
        String token = extractQrToken(rawPayload);
        if (token.isBlank()) {
            throw new IllegalArgumentException("Valid QR token or URL payload is required for fallback verification.");
        }
        String zone = (securityZone != null && !securityZone.isBlank()) ? securityZone.trim() : "Perimeter Entry Zone A";
        var template = mongoManager.getMongoTemplate();
        QrSessionRecord session = template != null
            ? template.findOne(Query.query(Criteria.where("token").is(token)), QrSessionRecord.class)
            : null;
        boolean expired = session != null && session.getExpiresAt() != null && Instant.now().isAfter(Instant.parse(session.getExpiresAt()));
        boolean valid = session != null && !expired;

        List<AccessAttemptRecord> existingAttempts = repo.findAllAccessAttemptsDesc();
        String attemptCode = "ACC-" + (2001 + existingAttempts.size());
        String nowIso = Instant.now().toString();

        AccessAttemptRecord attempt = new AccessAttemptRecord();
        attempt.setId("acc-" + UUID.randomUUID());
        attempt.setAttemptCode(attemptCode);
        attempt.setTimestamp(nowIso);
        attempt.setSecurityZone(zone);
        attempt.setVerificationMethod("QR_FALLBACK");
        attempt.setCameraPermission("DENIED");
        attempt.setFaceDetected(false);
        attempt.setFaceCount(0);
        attempt.setImageQuality("UNAVAILABLE");
        attempt.setLightingScore(0);
        attempt.setMatchedUserId(valid ? "QR-" + session.getNodeCode() : null);
        attempt.setMatchedUserName(valid ? "QR Verified Session (" + session.getNodeCode() + ")" : null);
        attempt.setSimilarityScore(0);
        attempt.setThresholdUsed(55);
        attempt.setFaceOutcome(valid ? "Manual verification required" : "Verification failed");
        attempt.setEyeRegionDetected(false);
        attempt.setBlinkCount(0);
        attempt.setRequiredBlinks(2);
        attempt.setLivenessStatus("Unable to determine");
        attempt.setAccessDecision(valid ? "Access Granted" : "Access Denied");
        attempt.setExplanation(valid
            ? "Alternative QR Access Verification succeeded for token " + session.getToken() + " (Node " + session.getNodeCode() + ")."
            : "QR fallback token is invalid or expired. Access denied.");
        attempt.setRecommendedAction(valid
            ? "Permitted via verified QR access fallback token; biometric fallback recorded."
            : "Generate a fresh QR token in QR Access Control and re-verify.");
        attempt.setQrToken(token);
        repo.saveAccessAttempt(attempt);

        if (valid && template != null) {
            session.setStatus("VERIFIED");
            session.setScanCount(session.getScanCount() + 1);
            session.setLastScannedAt(nowIso);
            template.save(session);
        }

        SecurityReportRecord report = buildAndSaveAccessReport(attempt);
        AlertRecord alert = null;
        if (!valid) {
            alert = new AlertRecord();
            alert.setId("alt-" + UUID.randomUUID());
            alert.setEventId("acc-" + attempt.getId());
            alert.setEventCode(attemptCode);
            alert.setDeviceId("QR-ACCESS-GATE");
            alert.setZone(zone);
            alert.setCategory("ACCESS_DENIED");
            alert.setSource("QR_FALLBACK");
            alert.setTimestamp(nowIso);
            alert.setSeverity("Warning");
            alert.setThreatScore(60);
            alert.setTitle("QR Fallback Access Denied (" + attemptCode + ")");
            alert.setMessage(attempt.getExplanation());
            alert.setRecommendedResponse(attempt.getRecommendedAction());
            alert.setSimulatedOutputs(new SimulatedOutputState(false, true, false));
            alertRepo.save(alert);
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("attempt", attempt);
        out.put("report", report);
        out.put("alert", alert);
        out.put("valid", valid);
        return out;
    }

    public Map<String, Object> listAccessAttempts(int limit) {
        List<AccessAttemptRecord> all = repo.findAllAccessAttemptsDesc();
        int safeLimit = Math.max(1, Math.min(300, limit));
        List<AccessAttemptRecord> slice = all.subList(0, Math.min(safeLimit, all.size()));
        return Map.of("attempts", slice, "total", slice.size());
    }

    public Map<String, Object> listReports(String reportType, String search) {
        List<SecurityReportRecord> all = repo.findAllReportsDesc();
        String q = search == null ? "" : search.trim().toLowerCase(Locale.ROOT);
        List<SecurityReportRecord> filtered = new ArrayList<>();
        for (SecurityReportRecord r : all) {
            if (reportType != null && !"ALL".equalsIgnoreCase(reportType) && !reportType.isBlank()
                && !reportType.equalsIgnoreCase(r.getReportType())) {
                continue;
            }
            if (!q.isEmpty()) {
                String hay = (r.getReportCode() + " " + r.getSourceRefCode() + " " + r.getSecurityZone() + " " + r.getExplanation()).toLowerCase(Locale.ROOT);
                if (!hay.contains(q)) continue;
            }
            filtered.add(r);
        }
        return Map.of("reports", filtered.subList(0, Math.min(200, filtered.size())), "total", filtered.size());
    }

    public SecurityReportRecord getReportById(String id) {
        return repo.findReportByIdOrCode(id);
    }

    @SuppressWarnings("unchecked")
    private SecurityReportRecord buildAndSaveAccessReport(AccessAttemptRecord attempt) {
        SecurityEventRecord latestEvent = null;
        try {
            Object items = dataStore.listEvents(null, null, null, null, "timestamp", "desc", 1, 1).get("items");
            if (items instanceof List<?> list && !list.isEmpty() && list.get(0) instanceof SecurityEventRecord ev) {
                latestEvent = ev;
            }
        } catch (Exception ignored) {}

        List<SecurityReportRecord> existingReports = repo.findAllReportsDesc();
        SecurityReportRecord report = new SecurityReportRecord();
        report.setId("rpt-" + UUID.randomUUID());
        report.setReportCode("RPT-" + (5001 + existingReports.size()));
        report.setReportType("ACCESS_CONTROL");
        report.setTimestamp(attempt.getTimestamp());
        report.setSecurityZone(attempt.getSecurityZone());
        report.setLocation(attempt.getSecurityZone());
        report.setSourceRefId(attempt.getId());
        report.setSourceRefCode(attempt.getAttemptCode());
        if (latestEvent != null && latestEvent.getReading() != null) {
            var r = latestEvent.getReading();
            Map<String, Object> summary = new LinkedHashMap<>();
            summary.put("deviceId", r.getDeviceId());
            summary.put("source", latestEvent.getSource());
            summary.put("pirIntensity", r.getPir().getIntensity());
            summary.put("pirMotionDetected", r.getPir().isMotionDetected());
            summary.put("pirStatus", r.getPir().getStatus());
            summary.put("acousticDb", r.getAcoustic().getDecibels());
            summary.put("acousticUnusual", r.getAcoustic().isUnusualSound());
            summary.put("acousticClassification", r.getAcoustic().getClassification());
            summary.put("acousticStatus", r.getAcoustic().getStatus());
            summary.put("vibrationIntensity", r.getVibration().getIntensity());
            summary.put("vibrationTampering", r.getVibration().isTamperingDetected());
            summary.put("vibrationStatus", r.getVibration().getStatus());
            report.setSensorReadingsSummary(summary);
            report.setSensorAvailability(Map.of(
                "pir", r.getPir().getStatus(),
                "acoustic", r.getAcoustic().getStatus(),
                "vibration", r.getVibration().getStatus(),
                "healthyCount", latestEvent.getAnalysis().getHealthySensorCount()
            ));
            report.setIndividualSensorAnalysis(latestEvent.getAnalysis().getSensorEvaluations());
            report.setFusionResult(latestEvent.getAnalysis().getOverallStatus() + " · " + latestEvent.getAnalysis().getClassification());
            report.setThreatScore(latestEvent.getAnalysis().getThreatScore());
            report.setThreatClassification(latestEvent.getAnalysis().getClassification());
        } else {
            report.setFusionResult("No sensor readings submitted yet");
        }
        report.setFaceVerificationResult(attempt.getFaceOutcome());
        report.setMatchedUserName(attempt.getMatchedUserName());
        report.setSimilarityScore(attempt.getSimilarityScore());
        report.setEyeLivenessResult(attempt.getLivenessStatus());
        report.setBlinkCount(attempt.getBlinkCount());
        report.setAccessDecision(attempt.getAccessDecision());
        report.setExplanation(attempt.getExplanation());
        report.setRecommendedAction(attempt.getRecommendedAction());
        return repo.saveReport(report);
    }

    private Map<String, Object> toSummary(FaceProfileRecord p) {
        Map<String, Object> map = new LinkedHashMap<>();
        map.put("id", p.getId());
        map.put("userId", p.getUserId());
        map.put("fullName", p.getFullName());
        map.put("role", p.getRole());
        map.put("department", p.getDepartment());
        map.put("authorized", p.isAuthorized());
        map.put("consentGiven", p.isConsentGiven());
        map.put("consentTimestamp", p.getConsentTimestamp());
        map.put("enrolledBy", p.getEnrolledBy());
        map.put("enrolledAt", p.getEnrolledAt());
        map.put("descriptorLength", p.getDescriptorLength());
        map.put("active", p.isActive());
        return map;
    }

    private boolean isValidDescriptor(List<Double> arr) {
        if (arr == null || arr.size() != 128) return false;
        for (Double v : arr) {
            if (v == null || !Double.isFinite(v) || Math.abs(v) > 10.0) return false;
        }
        return true;
    }

    private double euclideanDistance(List<Double> a, List<Double> b) {
        double sum = 0.0;
        int len = Math.min(a.size(), b.size());
        for (int i = 0; i < len; i++) {
            double diff = a.get(i) - b.get(i);
            sum += diff * diff;
        }
        return Math.sqrt(sum);
    }

    private String extractQrToken(String rawPayload) {
        if (rawPayload == null) return "";
        String t = rawPayload.trim();
        if (t.contains("qrToken=")) {
            int idx = t.indexOf("qrToken=");
            String rest = t.substring(idx + 8);
            int amp = rest.indexOf('&');
            return (amp >= 0 ? rest.substring(0, amp) : rest).trim();
        }
        return t;
    }
}
