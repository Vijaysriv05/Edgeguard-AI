package com.edgeguard.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class QrDtos {

    public static class QrGenerateRequest {
        @Size(max = 64)
        private String nodeCode = "EDGE-NODE-01";

        @Size(max = 80)
        private String purpose = "LANDING_SECURITY_ACCESS";

        public String getNodeCode() { return nodeCode; }
        public void setNodeCode(String nodeCode) { this.nodeCode = nodeCode; }
        public String getPurpose() { return purpose; }
        public void setPurpose(String purpose) { this.purpose = purpose; }
    }

    public static class QrScanRequest {
        @NotBlank(message = "QR code payload or token is required.")
        @Size(max = 1024, message = "QR code payload is too long.")
        private String rawPayload;

        @Size(max = 40)
        private String scanSource = "CAMERA_SCAN";

        @Size(max = 160)
        private String deviceInfo = "Web Browser";

        public String getRawPayload() { return rawPayload; }
        public void setRawPayload(String rawPayload) { this.rawPayload = rawPayload; }
        public String getScanSource() { return scanSource; }
        public void setScanSource(String scanSource) { this.scanSource = scanSource; }
        public String getDeviceInfo() { return deviceInfo; }
        public void setDeviceInfo(String deviceInfo) { this.deviceInfo = deviceInfo; }
    }
}
