package com.edgeguard.dto;

import com.edgeguard.model.AlertAndSettingsModels;
import jakarta.validation.constraints.*;

public class RequestDtos {

    public static class ManualSensorReadingRequest {
        private String submissionId;

        @NotBlank(message = "Device / Node ID is required (e.g. EDGE-NODE-01).")
        @Size(max = 64, message = "Device ID must be at most 64 characters.")
        private String deviceId = "EDGE-NODE-01";

        @Size(max = 80, message = "Zone label must be at most 80 characters.")
        private String zone = "Perimeter Entry Zone A";

        @Size(max = 120, message = "Location label must be at most 120 characters.")
        private String location = "Main Entry Perimeter";

        private String eventTimestamp;

        @Size(max = 280, message = "Notes must be at most 280 characters.")
        private String notes;

        @NotNull(message = "PIR Motion intensity is required.")
        @DecimalMin(value = "0.0", message = "PIR Motion intensity cannot be negative (0–100%).")
        @DecimalMax(value = "100.0", message = "PIR Motion intensity cannot exceed 100%.")
        private Double pirIntensity;

        private Boolean pirMotionDetected;

        @Pattern(regexp = "online|degraded|offline", flags = Pattern.Flag.CASE_INSENSITIVE,
                 message = "PIR channel status must be online, degraded, or offline.")
        private String pirStatus = "online";

        @NotNull(message = "Acoustic sound level (dB) is required.")
        @DecimalMin(value = "0.0", message = "Acoustic sound level cannot be negative (0–140 dB).")
        @DecimalMax(value = "140.0", message = "Acoustic sound level cannot exceed 140 dB.")
        private Double acousticDb;

        private Boolean acousticUnusualSound;
        private String acousticCategory;

        @Pattern(regexp = "online|degraded|offline", flags = Pattern.Flag.CASE_INSENSITIVE,
                 message = "Acoustic channel status must be online, degraded, or offline.")
        private String acousticStatus = "online";

        @NotNull(message = "Piezo Vibration intensity is required.")
        @DecimalMin(value = "0.0", message = "Piezo Vibration intensity cannot be negative (0–100%).")
        @DecimalMax(value = "100.0", message = "Piezo Vibration intensity cannot exceed 100%.")
        private Double vibrationIntensity;

        private Boolean vibrationTamperingDetected;

        @Pattern(regexp = "online|degraded|offline", flags = Pattern.Flag.CASE_INSENSITIVE,
                 message = "Vibration channel status must be online, degraded, or offline.")
        private String vibrationStatus = "online";

        private String source = "MANUAL";

        public String getSubmissionId() { return submissionId; }
        public void setSubmissionId(String submissionId) { this.submissionId = submissionId; }
        public String getDeviceId() { return deviceId; }
        public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
        public String getZone() { return zone; }
        public void setZone(String zone) { this.zone = zone; }
        public String getLocation() { return location; }
        public void setLocation(String location) { this.location = location; }
        public String getEventTimestamp() { return eventTimestamp; }
        public void setEventTimestamp(String eventTimestamp) { this.eventTimestamp = eventTimestamp; }
        public String getNotes() { return notes; }
        public void setNotes(String notes) { this.notes = notes; }
        public Double getPirIntensity() { return pirIntensity; }
        public void setPirIntensity(Double pirIntensity) { this.pirIntensity = pirIntensity; }
        public Boolean getPirMotionDetected() { return pirMotionDetected; }
        public void setPirMotionDetected(Boolean pirMotionDetected) { this.pirMotionDetected = pirMotionDetected; }
        public String getPirStatus() { return pirStatus; }
        public void setPirStatus(String pirStatus) { this.pirStatus = pirStatus; }
        public Double getAcousticDb() { return acousticDb; }
        public void setAcousticDb(Double acousticDb) { this.acousticDb = acousticDb; }
        public Boolean getAcousticUnusualSound() { return acousticUnusualSound; }
        public void setAcousticUnusualSound(Boolean acousticUnusualSound) { this.acousticUnusualSound = acousticUnusualSound; }
        public String getAcousticCategory() { return acousticCategory; }
        public void setAcousticCategory(String acousticCategory) { this.acousticCategory = acousticCategory; }
        public String getAcousticStatus() { return acousticStatus; }
        public void setAcousticStatus(String acousticStatus) { this.acousticStatus = acousticStatus; }
        public Double getVibrationIntensity() { return vibrationIntensity; }
        public void setVibrationIntensity(Double vibrationIntensity) { this.vibrationIntensity = vibrationIntensity; }
        public Boolean getVibrationTamperingDetected() { return vibrationTamperingDetected; }
        public void setVibrationTamperingDetected(Boolean vibrationTamperingDetected) { this.vibrationTamperingDetected = vibrationTamperingDetected; }
        public String getVibrationStatus() { return vibrationStatus; }
        public void setVibrationStatus(String vibrationStatus) { this.vibrationStatus = vibrationStatus; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
    }

    public static class CustomSensorInput {
        private String submissionId;
        private String deviceId = "EDGE-NODE-01";
        private String zone = "Perimeter Entry Zone A";
        private String notes;

        @Min(value = 0, message = "PIR intensity cannot be negative (0–100%).")
        @Max(value = 100, message = "PIR intensity cannot exceed 100%.")
        private int pirIntensity;
        private Boolean pirMotionDetected;
        private String pirStatus = "online";

        @DecimalMin(value = "0.0", message = "Acoustic sound level cannot be negative (0–140 dB).")
        @DecimalMax(value = "140.0", message = "Acoustic sound level cannot exceed 140 dB.")
        private double acousticDb;
        private Boolean acousticUnusual;
        private String acousticStatus = "online";

        @Min(value = 0, message = "Vibration intensity cannot be negative (0–100%).")
        @Max(value = 100, message = "Vibration intensity cannot exceed 100%.")
        private int vibrationIntensity;
        private Boolean vibrationTampering;
        private String vibrationStatus = "online";

        private Boolean persist = true;

        public String getSubmissionId() { return submissionId; }
        public void setSubmissionId(String submissionId) { this.submissionId = submissionId; }
        public String getDeviceId() { return deviceId; }
        public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
        public String getZone() { return zone; }
        public void setZone(String zone) { this.zone = zone; }
        public String getNotes() { return notes; }
        public void setNotes(String notes) { this.notes = notes; }
        public int getPirIntensity() { return pirIntensity; }
        public void setPirIntensity(int pirIntensity) { this.pirIntensity = pirIntensity; }
        public Boolean getPirMotionDetected() { return pirMotionDetected; }
        public void setPirMotionDetected(Boolean pirMotionDetected) { this.pirMotionDetected = pirMotionDetected; }
        public String getPirStatus() { return pirStatus; }
        public void setPirStatus(String pirStatus) { this.pirStatus = pirStatus; }
        public double getAcousticDb() { return acousticDb; }
        public void setAcousticDb(double acousticDb) { this.acousticDb = acousticDb; }
        public Boolean getAcousticUnusual() { return acousticUnusual; }
        public void setAcousticUnusual(Boolean acousticUnusual) { this.acousticUnusual = acousticUnusual; }
        public String getAcousticStatus() { return acousticStatus; }
        public void setAcousticStatus(String acousticStatus) { this.acousticStatus = acousticStatus; }
        public int getVibrationIntensity() { return vibrationIntensity; }
        public void setVibrationIntensity(int vibrationIntensity) { this.vibrationIntensity = vibrationIntensity; }
        public Boolean getVibrationTampering() { return vibrationTampering; }
        public void setVibrationTampering(Boolean vibrationTampering) { this.vibrationTampering = vibrationTampering; }
        public String getVibrationStatus() { return vibrationStatus; }
        public void setVibrationStatus(String vibrationStatus) { this.vibrationStatus = vibrationStatus; }
        public Boolean getPersist() { return persist; }
        public void setPersist(Boolean persist) { this.persist = persist; }
    }

    public static class SettingsPatchRequest {
        private String systemName;
        private String locationLabel;
        private Boolean monitoringEnabled;
        private Integer pollingIntervalMs;
        private Integer temporalWindowSec;
        private AlertAndSettingsModels.ThresholdConfig thresholds;
        private AlertAndSettingsModels.SensorThresholdsConfig sensorThresholds;
        private AlertAndSettingsModels.SensorReliabilityConfig sensorReliability;
        private AlertAndSettingsModels.BiometricConfig biometrics;
        private AlertAndSettingsModels.AlertPreferences alerts;

        public String getSystemName() { return systemName; }
        public void setSystemName(String systemName) { this.systemName = systemName; }
        public String getLocationLabel() { return locationLabel; }
        public void setLocationLabel(String locationLabel) { this.locationLabel = locationLabel; }
        public Boolean getMonitoringEnabled() { return monitoringEnabled; }
        public void setMonitoringEnabled(Boolean monitoringEnabled) { this.monitoringEnabled = monitoringEnabled; }
        public Integer getPollingIntervalMs() { return pollingIntervalMs; }
        public void setPollingIntervalMs(Integer pollingIntervalMs) { this.pollingIntervalMs = pollingIntervalMs; }
        public Integer getTemporalWindowSec() { return temporalWindowSec; }
        public void setTemporalWindowSec(Integer temporalWindowSec) { this.temporalWindowSec = temporalWindowSec; }
        public AlertAndSettingsModels.ThresholdConfig getThresholds() { return thresholds; }
        public void setThresholds(AlertAndSettingsModels.ThresholdConfig thresholds) { this.thresholds = thresholds; }
        public AlertAndSettingsModels.SensorThresholdsConfig getSensorThresholds() { return sensorThresholds; }
        public void setSensorThresholds(AlertAndSettingsModels.SensorThresholdsConfig sensorThresholds) { this.sensorThresholds = sensorThresholds; }
        public AlertAndSettingsModels.SensorReliabilityConfig getSensorReliability() { return sensorReliability; }
        public void setSensorReliability(AlertAndSettingsModels.SensorReliabilityConfig sensorReliability) { this.sensorReliability = sensorReliability; }
        public AlertAndSettingsModels.BiometricConfig getBiometrics() { return biometrics; }
        public void setBiometrics(AlertAndSettingsModels.BiometricConfig biometrics) { this.biometrics = biometrics; }
        public AlertAndSettingsModels.AlertPreferences getAlerts() { return alerts; }
        public void setAlerts(AlertAndSettingsModels.AlertPreferences alerts) { this.alerts = alerts; }
    }

    public static class ManualAlertRequest {
        @NotBlank
        private String severity;
        @NotBlank
        private String title;
        @NotBlank
        private String message;
        @NotBlank
        private String recommendedResponse;
        private int threatScore = 75;

        public String getSeverity() { return severity; }
        public void setSeverity(String severity) { this.severity = severity; }
        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
        public String getRecommendedResponse() { return recommendedResponse; }
        public void setRecommendedResponse(String recommendedResponse) { this.recommendedResponse = recommendedResponse; }
        public int getThreatScore() { return threatScore; }
        public void setThreatScore(int threatScore) { this.threatScore = threatScore; }
    }

    public static class FaceEnrollRequest {
        @NotBlank(message = "Authorized User ID is required.")
        private String userId;
        @NotBlank(message = "Full Name is required.")
        private String fullName;
        private String role = "Authorized User";
        private String department = "Security Operations";
        private boolean authorized = true;
        private boolean consentGiven;
        private java.util.List<Double> descriptor;

        public String getUserId() { return userId; }
        public void setUserId(String userId) { this.userId = userId; }
        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
        public String getDepartment() { return department; }
        public void setDepartment(String department) { this.department = department; }
        public boolean isAuthorized() { return authorized; }
        public void setAuthorized(boolean authorized) { this.authorized = authorized; }
        public boolean isConsentGiven() { return consentGiven; }
        public void setConsentGiven(boolean consentGiven) { this.consentGiven = consentGiven; }
        public java.util.List<Double> getDescriptor() { return descriptor; }
        public void setDescriptor(java.util.List<Double> descriptor) { this.descriptor = descriptor; }
    }

    public static class AccessVerifyRequest {
        private String securityZone = "Perimeter Entry Zone A";
        private String cameraPermission = "GRANTED";
        private boolean faceDetected;
        private int faceCount;
        private String imageQuality = "GOOD";
        private int lightingScore = 70;
        private boolean eyeRegionDetected;
        private int blinkCount;
        private Integer requiredBlinks;
        private String livenessStatus = "Unable to determine";
        private java.util.List<Double> descriptor;

        public String getSecurityZone() { return securityZone; }
        public void setSecurityZone(String securityZone) { this.securityZone = securityZone; }
        public String getCameraPermission() { return cameraPermission; }
        public void setCameraPermission(String cameraPermission) { this.cameraPermission = cameraPermission; }
        public boolean isFaceDetected() { return faceDetected; }
        public void setFaceDetected(boolean faceDetected) { this.faceDetected = faceDetected; }
        public int getFaceCount() { return faceCount; }
        public void setFaceCount(int faceCount) { this.faceCount = faceCount; }
        public String getImageQuality() { return imageQuality; }
        public void setImageQuality(String imageQuality) { this.imageQuality = imageQuality; }
        public int getLightingScore() { return lightingScore; }
        public void setLightingScore(int lightingScore) { this.lightingScore = lightingScore; }
        public boolean isEyeRegionDetected() { return eyeRegionDetected; }
        public void setEyeRegionDetected(boolean eyeRegionDetected) { this.eyeRegionDetected = eyeRegionDetected; }
        public int getBlinkCount() { return blinkCount; }
        public void setBlinkCount(int blinkCount) { this.blinkCount = blinkCount; }
        public Integer getRequiredBlinks() { return requiredBlinks; }
        public void setRequiredBlinks(Integer requiredBlinks) { this.requiredBlinks = requiredBlinks; }
        public String getLivenessStatus() { return livenessStatus; }
        public void setLivenessStatus(String livenessStatus) { this.livenessStatus = livenessStatus; }
        public java.util.List<Double> getDescriptor() { return descriptor; }
        public void setDescriptor(java.util.List<Double> descriptor) { this.descriptor = descriptor; }
    }

    public static class LivenessRecordRequest {
        private String securityZone = "Perimeter Entry Zone A";
        private boolean faceDetected;
        private boolean eyeRegionDetected;
        private int blinkCount;
        private double avgEarOpen;
        private double minEarBlink;
        private int lightingScore;
        private String livenessStatus = "Unable to determine";

        public String getSecurityZone() { return securityZone; }
        public void setSecurityZone(String securityZone) { this.securityZone = securityZone; }
        public boolean isFaceDetected() { return faceDetected; }
        public void setFaceDetected(boolean faceDetected) { this.faceDetected = faceDetected; }
        public boolean isEyeRegionDetected() { return eyeRegionDetected; }
        public void setEyeRegionDetected(boolean eyeRegionDetected) { this.eyeRegionDetected = eyeRegionDetected; }
        public int getBlinkCount() { return blinkCount; }
        public void setBlinkCount(int blinkCount) { this.blinkCount = blinkCount; }
        public double getAvgEarOpen() { return avgEarOpen; }
        public void setAvgEarOpen(double avgEarOpen) { this.avgEarOpen = avgEarOpen; }
        public double getMinEarBlink() { return minEarBlink; }
        public void setMinEarBlink(double minEarBlink) { this.minEarBlink = minEarBlink; }
        public int getLightingScore() { return lightingScore; }
        public void setLightingScore(int lightingScore) { this.lightingScore = lightingScore; }
        public String getLivenessStatus() { return livenessStatus; }
        public void setLivenessStatus(String livenessStatus) { this.livenessStatus = livenessStatus; }
    }
}
