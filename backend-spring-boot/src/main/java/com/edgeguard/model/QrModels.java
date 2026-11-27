package com.edgeguard.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

public class QrModels {

    @Document(collection = "qr_sessions")
    public static class QrSessionRecord {
        @Id
        private String id;

        @Indexed(unique = true)
        private String token;

        private String nodeCode;
        private String purpose;
        private String status; // PENDING | VERIFIED | EXPIRED
        private String createdAt;
        private String expiresAt;
        private String lastScannedAt;
        private int scanCount;
        private String lastDeviceInfo;

        public QrSessionRecord() {}

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }
        public String getNodeCode() { return nodeCode; }
        public void setNodeCode(String nodeCode) { this.nodeCode = nodeCode; }
        public String getPurpose() { return purpose; }
        public void setPurpose(String purpose) { this.purpose = purpose; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getCreatedAt() { return createdAt; }
        public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
        public String getExpiresAt() { return expiresAt; }
        public void setExpiresAt(String expiresAt) { this.expiresAt = expiresAt; }
        public String getLastScannedAt() { return lastScannedAt; }
        public void setLastScannedAt(String lastScannedAt) { this.lastScannedAt = lastScannedAt; }
        public int getScanCount() { return scanCount; }
        public void setScanCount(int scanCount) { this.scanCount = scanCount; }
        public String getLastDeviceInfo() { return lastDeviceInfo; }
        public void setLastDeviceInfo(String lastDeviceInfo) { this.lastDeviceInfo = lastDeviceInfo; }
    }

    @Document(collection = "qr_scan_logs")
    public static class QrScanLogRecord {
        @Id
        private String id;
        private String sessionId;
        private String token;
        private String nodeCode;
        private String scannedAt;
        private String scanSource; // CAMERA_SCAN | IMAGE_SCAN | URL_SCAN | MANUAL_TOKEN
        private String deviceInfo;
        private int threatScoreSnapshot;
        private String classificationSnapshot;
        private String verificationStatus; // VERIFIED | EXPIRED | INVALID

        public QrScanLogRecord() {}

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getSessionId() { return sessionId; }
        public void setSessionId(String sessionId) { this.sessionId = sessionId; }
        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }
        public String getNodeCode() { return nodeCode; }
        public void setNodeCode(String nodeCode) { this.nodeCode = nodeCode; }
        public String getScannedAt() { return scannedAt; }
        public void setScannedAt(String scannedAt) { this.scannedAt = scannedAt; }
        public String getScanSource() { return scanSource; }
        public void setScanSource(String scanSource) { this.scanSource = scanSource; }
        public String getDeviceInfo() { return deviceInfo; }
        public void setDeviceInfo(String deviceInfo) { this.deviceInfo = deviceInfo; }
        public int getThreatScoreSnapshot() { return threatScoreSnapshot; }
        public void setThreatScoreSnapshot(int threatScoreSnapshot) { this.threatScoreSnapshot = threatScoreSnapshot; }
        public String getClassificationSnapshot() { return classificationSnapshot; }
        public void setClassificationSnapshot(String classificationSnapshot) { this.classificationSnapshot = classificationSnapshot; }
        public String getVerificationStatus() { return verificationStatus; }
        public void setVerificationStatus(String verificationStatus) { this.verificationStatus = verificationStatus; }
    }
}
