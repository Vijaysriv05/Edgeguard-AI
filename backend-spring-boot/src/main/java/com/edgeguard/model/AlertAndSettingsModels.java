package com.edgeguard.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

public class AlertAndSettingsModels {

    public static class SimulatedOutputState {
        private boolean buzzerActive;
        private boolean warningLedActive;
        private boolean criticalAlarmActive;

        public SimulatedOutputState() {}

        public SimulatedOutputState(boolean buzzerActive, boolean warningLedActive, boolean criticalAlarmActive) {
            this.buzzerActive = buzzerActive;
            this.warningLedActive = warningLedActive;
            this.criticalAlarmActive = criticalAlarmActive;
        }

        public boolean isBuzzerActive() { return buzzerActive; }
        public void setBuzzerActive(boolean buzzerActive) { this.buzzerActive = buzzerActive; }
        public boolean isWarningLedActive() { return warningLedActive; }
        public void setWarningLedActive(boolean warningLedActive) { this.warningLedActive = warningLedActive; }
        public boolean isCriticalAlarmActive() { return criticalAlarmActive; }
        public void setCriticalAlarmActive(boolean criticalAlarmActive) { this.criticalAlarmActive = criticalAlarmActive; }
    }

    @Document(collection = "alerts")
    public static class AlertRecord {
        @Id
        private String id;
        private String eventId;
        private String eventCode;
        private String deviceId;
        private String zone;
        private String category;
        private String source;
        private String timestamp;
        private String severity; // Normal | Warning | Critical (also compatible with Suspicious)
        private int threatScore;
        private String title;
        private String message;
        private String recommendedResponse;
        private boolean read;
        private boolean acknowledged;
        private String acknowledgedAt;
        private boolean resolved;
        private String resolvedAt;
        private SimulatedOutputState simulatedOutputs;

        public AlertRecord() {}

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getEventId() { return eventId; }
        public void setEventId(String eventId) { this.eventId = eventId; }
        public String getEventCode() { return eventCode; }
        public void setEventCode(String eventCode) { this.eventCode = eventCode; }
        public String getDeviceId() { return deviceId; }
        public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
        public String getZone() { return zone; }
        public void setZone(String zone) { this.zone = zone; }
        public String getCategory() { return category; }
        public void setCategory(String category) { this.category = category; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getTimestamp() { return timestamp; }
        public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
        public String getSeverity() { return severity; }
        public void setSeverity(String severity) { this.severity = severity; }
        public int getThreatScore() { return threatScore; }
        public void setThreatScore(int threatScore) { this.threatScore = threatScore; }
        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
        public String getRecommendedResponse() { return recommendedResponse; }
        public void setRecommendedResponse(String recommendedResponse) { this.recommendedResponse = recommendedResponse; }
        public boolean isRead() { return read; }
        public void setRead(boolean read) { this.read = read; }
        public boolean isAcknowledged() { return acknowledged; }
        public void setAcknowledged(boolean acknowledged) { this.acknowledged = acknowledged; }
        public String getAcknowledgedAt() { return acknowledgedAt; }
        public void setAcknowledgedAt(String acknowledgedAt) { this.acknowledgedAt = acknowledgedAt; }
        public boolean isResolved() { return resolved; }
        public void setResolved(boolean resolved) { this.resolved = resolved; }
        public String getResolvedAt() { return resolvedAt; }
        public void setResolvedAt(String resolvedAt) { this.resolvedAt = resolvedAt; }
        public SimulatedOutputState getSimulatedOutputs() { return simulatedOutputs; }
        public void setSimulatedOutputs(SimulatedOutputState simulatedOutputs) { this.simulatedOutputs = simulatedOutputs; }
    }

    public static class ThresholdConfig {
        private int safeMax = 24;
        private int lowRiskMax = 49;
        private int suspiciousMax = 74;

        public int getSafeMax() { return safeMax; }
        public void setSafeMax(int safeMax) { this.safeMax = safeMax; }
        public int getLowRiskMax() { return lowRiskMax; }
        public void setLowRiskMax(int lowRiskMax) { this.lowRiskMax = lowRiskMax; }
        public int getSuspiciousMax() { return suspiciousMax; }
        public void setSuspiciousMax(int suspiciousMax) { this.suspiciousMax = suspiciousMax; }
    }

    /**
     * Configurable per-sensor physical thresholds for Normal, Warning, and Critical evaluation.
     * Defaults:
     *  - PIR Motion (%): Normal < 30, Warning 30–69, Critical >= 70
     *  - Acoustic Sound (dB): Normal < 55, Warning 55–79.9, Critical >= 80
     *  - Piezo Vibration (%): Normal < 30, Warning 30–69, Critical >= 70
     */
    public static class SensorThresholdsConfig {
        private double pirWarningMin = 30.0;
        private double pirCriticalMin = 70.0;
        private double acousticWarningMin = 55.0;
        private double acousticCriticalMin = 80.0;
        private double vibrationWarningMin = 30.0;
        private double vibrationCriticalMin = 70.0;

        public double getPirWarningMin() { return pirWarningMin; }
        public void setPirWarningMin(double pirWarningMin) { this.pirWarningMin = pirWarningMin; }
        public double getPirCriticalMin() { return pirCriticalMin; }
        public void setPirCriticalMin(double pirCriticalMin) { this.pirCriticalMin = pirCriticalMin; }
        public double getAcousticWarningMin() { return acousticWarningMin; }
        public void setAcousticWarningMin(double acousticWarningMin) { this.acousticWarningMin = acousticWarningMin; }
        public double getAcousticCriticalMin() { return acousticCriticalMin; }
        public void setAcousticCriticalMin(double acousticCriticalMin) { this.acousticCriticalMin = acousticCriticalMin; }
        public double getVibrationWarningMin() { return vibrationWarningMin; }
        public void setVibrationWarningMin(double vibrationWarningMin) { this.vibrationWarningMin = vibrationWarningMin; }
        public double getVibrationCriticalMin() { return vibrationCriticalMin; }
        public void setVibrationCriticalMin(double vibrationCriticalMin) { this.vibrationCriticalMin = vibrationCriticalMin; }
    }

    public static class SensorReliabilityConfig {
        private double pir = 0.94;
        private double acoustic = 0.88;
        private double vibration = 0.92;

        public double getPir() { return pir; }
        public void setPir(double pir) { this.pir = pir; }
        public double getAcoustic() { return acoustic; }
        public void setAcoustic(double acoustic) { this.acoustic = acoustic; }
        public double getVibration() { return vibration; }
        public void setVibration(double vibration) { this.vibration = vibration; }
    }

    public static class AlertPreferences {
        private boolean autoGenerateOnSuspicious = true;
        private boolean autoGenerateOnCritical = true;
        private boolean buzzerSimulationEnabled = true;
        private boolean ledSimulationEnabled = true;

        public boolean isAutoGenerateOnSuspicious() { return autoGenerateOnSuspicious; }
        public void setAutoGenerateOnSuspicious(boolean autoGenerateOnSuspicious) { this.autoGenerateOnSuspicious = autoGenerateOnSuspicious; }
        public boolean isAutoGenerateOnCritical() { return autoGenerateOnCritical; }
        public void setAutoGenerateOnCritical(boolean autoGenerateOnCritical) { this.autoGenerateOnCritical = autoGenerateOnCritical; }
        public boolean isBuzzerSimulationEnabled() { return buzzerSimulationEnabled; }
        public void setBuzzerSimulationEnabled(boolean buzzerSimulationEnabled) { this.buzzerSimulationEnabled = buzzerSimulationEnabled; }
        public boolean isLedSimulationEnabled() { return ledSimulationEnabled; }
        public void setLedSimulationEnabled(boolean ledSimulationEnabled) { this.ledSimulationEnabled = ledSimulationEnabled; }
    }

    public static class BiometricConfig {
        private int faceSimilarityThreshold = 55;
        private int requiredBlinks = 2;
        private int maxFailedAttemptsWindow = 3;

        public int getFaceSimilarityThreshold() { return faceSimilarityThreshold; }
        public void setFaceSimilarityThreshold(int faceSimilarityThreshold) { this.faceSimilarityThreshold = faceSimilarityThreshold; }
        public int getRequiredBlinks() { return requiredBlinks; }
        public void setRequiredBlinks(int requiredBlinks) { this.requiredBlinks = requiredBlinks; }
        public int getMaxFailedAttemptsWindow() { return maxFailedAttemptsWindow; }
        public void setMaxFailedAttemptsWindow(int maxFailedAttemptsWindow) { this.maxFailedAttemptsWindow = maxFailedAttemptsWindow; }
    }

    @Document(collection = "system_settings")
    public static class SystemSettings {
        @Id
        private String id = "default";
        private String systemName = "EdgeGuard AI Perimeter Node 01";
        private String locationLabel = "Sector A · Main Entry Lab";
        private boolean monitoringEnabled = true;
        private int pollingIntervalMs = 2500;
        private int temporalWindowSec = 15;
        private ThresholdConfig thresholds = new ThresholdConfig();
        private SensorThresholdsConfig sensorThresholds = new SensorThresholdsConfig();
        private SensorReliabilityConfig sensorReliability = new SensorReliabilityConfig();
        private BiometricConfig biometrics = new BiometricConfig();
        private AlertPreferences alerts = new AlertPreferences();
        private String updatedAt;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getSystemName() { return systemName; }
        public void setSystemName(String systemName) { this.systemName = systemName; }
        public String getLocationLabel() { return locationLabel; }
        public void setLocationLabel(String locationLabel) { this.locationLabel = locationLabel; }
        public boolean isMonitoringEnabled() { return monitoringEnabled; }
        public void setMonitoringEnabled(boolean monitoringEnabled) { this.monitoringEnabled = monitoringEnabled; }
        public int getPollingIntervalMs() { return pollingIntervalMs; }
        public void setPollingIntervalMs(int pollingIntervalMs) { this.pollingIntervalMs = pollingIntervalMs; }
        public int getTemporalWindowSec() { return temporalWindowSec; }
        public void setTemporalWindowSec(int temporalWindowSec) { this.temporalWindowSec = temporalWindowSec; }
        public ThresholdConfig getThresholds() { return thresholds; }
        public void setThresholds(ThresholdConfig thresholds) { this.thresholds = thresholds; }
        public SensorThresholdsConfig getSensorThresholds() { return sensorThresholds; }
        public void setSensorThresholds(SensorThresholdsConfig sensorThresholds) { this.sensorThresholds = sensorThresholds; }
        public SensorReliabilityConfig getSensorReliability() { return sensorReliability; }
        public void setSensorReliability(SensorReliabilityConfig sensorReliability) { this.sensorReliability = sensorReliability; }
        public BiometricConfig getBiometrics() { return biometrics; }
        public void setBiometrics(BiometricConfig biometrics) { this.biometrics = biometrics; }
        public AlertPreferences getAlerts() { return alerts; }
        public void setAlerts(AlertPreferences alerts) { this.alerts = alerts; }
        public String getUpdatedAt() { return updatedAt; }
        public void setUpdatedAt(String updatedAt) { this.updatedAt = updatedAt; }
    }

    public static class DatabaseStatusInfo {
        private String storageMode; // mongodb | disconnected
        private String status; // connected | disconnected | error
        private String databaseName;
        private String hostLabel;
        private boolean uriConfigured;
        private String errorMessage;
        private CollectionCounts collections;

        public static class CollectionCounts {
            private long sensor_readings;
            private long security_events;
            private long alerts;
            private long system_settings;
            private long face_profiles;
            private long access_attempts;
            private long security_reports;

            public CollectionCounts() {}

            public CollectionCounts(long sensor_readings, long security_events, long alerts, long system_settings) {
                this.sensor_readings = sensor_readings;
                this.security_events = security_events;
                this.alerts = alerts;
                this.system_settings = system_settings;
            }

            public CollectionCounts(long sensor_readings, long security_events, long alerts, long system_settings,
                                    long face_profiles, long access_attempts, long security_reports) {
                this.sensor_readings = sensor_readings;
                this.security_events = security_events;
                this.alerts = alerts;
                this.system_settings = system_settings;
                this.face_profiles = face_profiles;
                this.access_attempts = access_attempts;
                this.security_reports = security_reports;
            }

            public long getSensor_readings() { return sensor_readings; }
            public void setSensor_readings(long sensor_readings) { this.sensor_readings = sensor_readings; }
            public long getSecurity_events() { return security_events; }
            public void setSecurity_events(long security_events) { this.security_events = security_events; }
            public long getAlerts() { return alerts; }
            public void setAlerts(long alerts) { this.alerts = alerts; }
            public long getSystem_settings() { return system_settings; }
            public void setSystem_settings(long system_settings) { this.system_settings = system_settings; }
            public long getFace_profiles() { return face_profiles; }
            public void setFace_profiles(long face_profiles) { this.face_profiles = face_profiles; }
            public long getAccess_attempts() { return access_attempts; }
            public void setAccess_attempts(long access_attempts) { this.access_attempts = access_attempts; }
            public long getSecurity_reports() { return security_reports; }
            public void setSecurity_reports(long security_reports) { this.security_reports = security_reports; }
        }

        public String getStorageMode() { return storageMode; }
        public void setStorageMode(String storageMode) { this.storageMode = storageMode; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getDatabaseName() { return databaseName; }
        public void setDatabaseName(String databaseName) { this.databaseName = databaseName; }
        public String getHostLabel() { return hostLabel; }
        public void setHostLabel(String hostLabel) { this.hostLabel = hostLabel; }
        public boolean isUriConfigured() { return uriConfigured; }
        public void setUriConfigured(boolean uriConfigured) { this.uriConfigured = uriConfigured; }
        public String getErrorMessage() { return errorMessage; }
        public void setErrorMessage(String errorMessage) { this.errorMessage = errorMessage; }
        public CollectionCounts getCollections() { return collections; }
        public void setCollections(CollectionCounts collections) { this.collections = collections; }
    }
}
