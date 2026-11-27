package com.edgeguard.service;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.dto.QrDtos.QrGenerateRequest;
import com.edgeguard.dto.QrDtos.QrScanRequest;
import com.edgeguard.model.QrModels.QrScanLogRecord;
import com.edgeguard.model.QrModels.QrSessionRecord;
import com.edgeguard.model.SecurityEventModels.SecurityEventRecord;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.URLDecoder;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;

@Service
public class QrService {

    private final MongoConnectionManager mongoManager;
    private final DataStoreService dataStore;
    private final ObjectMapper objectMapper = new ObjectMapper();

    public QrService(MongoConnectionManager mongoManager, DataStoreService dataStore) {
        this.mongoManager = mongoManager;
        this.dataStore = dataStore;
    }

    public Map<String, Object> generateSession(QrGenerateRequest req) {
        ensureMongoConnected();
        MongoTemplate template = mongoManager.getMongoTemplate();

        String nodeCode = (req != null && req.getNodeCode() != null && !req.getNodeCode().isBlank())
            ? req.getNodeCode().trim()
            : "EDGE-NODE-01";
        String purpose = (req != null && req.getPurpose() != null && !req.getPurpose().isBlank())
            ? req.getPurpose().trim()
            : "LANDING_SECURITY_ACCESS";

        Instant now = Instant.now();
        Instant expires = now.plus(15, ChronoUnit.MINUTES);
        String shortHex = UUID.randomUUID().toString().replace("-", "").substring(0, 12).toUpperCase(Locale.ROOT);
        String token = "EGQR-" + shortHex;

        QrSessionRecord session = new QrSessionRecord();
        session.setId(UUID.randomUUID().toString());
        session.setToken(token);
        session.setNodeCode(nodeCode);
        session.setPurpose(purpose);
        session.setStatus("PENDING");
        session.setCreatedAt(now.toString());
        session.setExpiresAt(expires.toString());
        session.setScanCount(0);

        template.save(session);

        Map<String, Object> response = new LinkedHashMap<>();
        response.put("session", session);
        response.put("databaseName", mongoManager.getDatabaseName());
        response.put("collection", "qr_sessions");
        return response;
    }

    public Map<String, Object> scanAndVerify(QrScanRequest req) {
        ensureMongoConnected();
        MongoTemplate template = mongoManager.getMongoTemplate();

        String extractedToken = extractToken(req.getRawPayload());
        if (extractedToken.isBlank()) {
            throw new IllegalArgumentException("Could not find a valid EdgeGuard QR token inside the scanned payload.");
        }

        String scanSource = (req.getScanSource() == null || req.getScanSource().isBlank())
            ? "CAMERA_SCAN"
            : req.getScanSource().trim();
        String deviceInfo = (req.getDeviceInfo() == null || req.getDeviceInfo().isBlank())
            ? "Web Browser"
            : req.getDeviceInfo().trim();

        SecurityEventRecord latestEvent = null;
        try {
            Object rawItems = dataStore.listEvents(null, null, null, null, "timestamp", "desc", 1, 1).get("items");
            if (rawItems instanceof List<?> list && !list.isEmpty() && list.get(0) instanceof SecurityEventRecord rec) {
                latestEvent = rec;
            }
        } catch (Exception ignored) {}

        int threatScore = latestEvent != null && latestEvent.getAnalysis() != null
            ? latestEvent.getAnalysis().getThreatScore()
            : 0;
        String classification = latestEvent != null && latestEvent.getAnalysis() != null
            ? latestEvent.getAnalysis().getClassification()
            : "Safe";

        QrSessionRecord session = template.findOne(
            Query.query(Criteria.where("token").is(extractedToken)),
            QrSessionRecord.class
        );

        String nowIso = Instant.now().toString();
        if (session == null) {
            QrScanLogRecord invalidLog = buildScanLog(
                null,
                extractedToken,
                "UNKNOWN",
                nowIso,
                scanSource,
                deviceInfo,
                threatScore,
                classification,
                "INVALID"
            );
            template.save(invalidLog);
            throw new QrNotFoundException("QR code token \"" + extractedToken + "\" was not found in MongoDB.");
        }

        if (isExpired(session)) {
            session.setStatus("EXPIRED");
            template.save(session);
            QrScanLogRecord expiredLog = buildScanLog(
                session.getId(),
                session.getToken(),
                session.getNodeCode(),
                nowIso,
                scanSource,
                deviceInfo,
                threatScore,
                classification,
                "EXPIRED"
            );
            template.save(expiredLog);
            throw new QrExpiredException("QR token \"" + session.getToken() + "\" has expired. Please generate a fresh QR code.");
        }

        session.setStatus("VERIFIED");
        session.setScanCount(session.getScanCount() + 1);
        session.setLastScannedAt(nowIso);
        session.setLastDeviceInfo(deviceInfo);
        template.save(session);

        QrScanLogRecord scanLog = buildScanLog(
            session.getId(),
            session.getToken(),
            session.getNodeCode(),
            nowIso,
            scanSource,
            deviceInfo,
            threatScore,
            classification,
            "VERIFIED"
        );
        template.save(scanLog);

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("verified", true);
        result.put("message", "QR code verified and recorded in MongoDB Atlas.");
        result.put("session", session);
        result.put("scanLog", scanLog);
        result.put("databaseName", mongoManager.getDatabaseName());
        result.put("collectionsUpdated", List.of("qr_sessions", "qr_scan_logs"));
        result.put("latestThreatScore", threatScore);
        result.put("latestClassification", classification);
        return result;
    }

    public Map<String, Object> getSessionStatus(String token) {
        ensureMongoConnected();
        MongoTemplate template = mongoManager.getMongoTemplate();
        String cleanToken = extractToken(token);
        QrSessionRecord session = template.findOne(
            Query.query(Criteria.where("token").is(cleanToken)),
            QrSessionRecord.class
        );
        if (session == null) {
            throw new QrNotFoundException("QR session not found.");
        }
        if ("PENDING".equals(session.getStatus()) && isExpired(session)) {
            session.setStatus("EXPIRED");
            template.save(session);
        }
        return Map.of(
            "session", session,
            "databaseName", mongoManager.getDatabaseName()
        );
    }

    public Map<String, Object> getRecentScanLogs(int limit) {
        ensureMongoConnected();
        int clamped = Math.min(25, Math.max(1, limit));
        MongoTemplate template = mongoManager.getMongoTemplate();
        Query q = new Query().with(Sort.by(Sort.Direction.DESC, "scannedAt")).limit(clamped);
        List<QrScanLogRecord> logs = template.find(q, QrScanLogRecord.class);
        long totalSessions = template.getCollection("qr_sessions").countDocuments();
        long totalScans = template.getCollection("qr_scan_logs").countDocuments();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("logs", logs);
        res.put("totalSessions", totalSessions);
        res.put("totalScans", totalScans);
        res.put("databaseName", mongoManager.getDatabaseName());
        return res;
    }

    public static String extractToken(String rawPayload) {
        if (rawPayload == null) return "";
        String trimmed = rawPayload.trim();
        if (trimmed.isEmpty()) return "";

        // 1. JSON payload {"qrToken": "..."} or {"token": "..."}
        if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
            try {
                JsonNode node = new ObjectMapper().readTree(trimmed);
                if (node.hasNonNull("qrToken")) return node.get("qrToken").asText("").trim();
                if (node.hasNonNull("token")) return node.get("token").asText("").trim();
            } catch (Exception ignored) {}
        }

        // 2. URL containing ?qrToken=... or ?token=...
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://") || trimmed.contains("qrToken=")) {
            try {
                String queryPart = trimmed.contains("?")
                    ? trimmed.substring(trimmed.indexOf('?') + 1)
                    : URI.create(trimmed).getRawQuery();
                if (queryPart != null) {
                    for (String pair : queryPart.split("&")) {
                        int eq = pair.indexOf('=');
                        if (eq > 0) {
                            String key = URLDecoder.decode(pair.substring(0, eq), StandardCharsets.UTF_8);
                            if ("qrToken".equals(key) || "token".equals(key)) {
                                return URLDecoder.decode(pair.substring(eq + 1), StandardCharsets.UTF_8).trim();
                            }
                        }
                    }
                }
            } catch (Exception ignored) {}
        }

        // 3. Direct token string (e.g. EGQR-A1B2C3D4E5F6)
        return trimmed;
    }

    private boolean isExpired(QrSessionRecord session) {
        if (session.getExpiresAt() == null || session.getExpiresAt().isBlank()) return false;
        try {
            return Instant.now().isAfter(Instant.parse(session.getExpiresAt()));
        } catch (Exception e) {
            return false;
        }
    }

    private QrScanLogRecord buildScanLog(
        String sessionId,
        String token,
        String nodeCode,
        String scannedAt,
        String scanSource,
        String deviceInfo,
        int threatScore,
        String classification,
        String verificationStatus
    ) {
        QrScanLogRecord log = new QrScanLogRecord();
        log.setId(UUID.randomUUID().toString());
        log.setSessionId(sessionId);
        log.setToken(token);
        log.setNodeCode(nodeCode);
        log.setScannedAt(scannedAt);
        log.setScanSource(scanSource);
        log.setDeviceInfo(deviceInfo);
        log.setThreatScoreSnapshot(threatScore);
        log.setClassificationSnapshot(classification);
        log.setVerificationStatus(verificationStatus);
        return log;
    }

    private void ensureMongoConnected() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            throw new DatabaseUnavailableException(
                mongoManager.getDiagnosticMessage("Real QR session persistence and scan verification")
            );
        }
    }

    public static class QrNotFoundException extends RuntimeException {
        public QrNotFoundException(String message) { super(message); }
    }

    public static class QrExpiredException extends RuntimeException {
        public QrExpiredException(String message) { super(message); }
    }
}
