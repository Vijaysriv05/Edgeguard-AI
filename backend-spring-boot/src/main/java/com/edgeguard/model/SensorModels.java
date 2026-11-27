package com.edgeguard.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

public class SensorModels {

    public static class PirSensorData {
        private boolean motionDetected;
        private int intensity;
        private String status; // online | degraded | offline
        private double reliability;
        private String zone;

        public PirSensorData() {}

        public PirSensorData(boolean motionDetected, int intensity, String status, double reliability, String zone) {
            this.motionDetected = motionDetected;
            this.intensity = intensity;
            this.status = status;
            this.reliability = reliability;
            this.zone = zone;
        }

        public boolean isMotionDetected() { return motionDetected; }
        public void setMotionDetected(boolean motionDetected) { this.motionDetected = motionDetected; }
        public int getIntensity() { return intensity; }
        public void setIntensity(int intensity) { this.intensity = intensity; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public double getReliability() { return reliability; }
        public void setReliability(double reliability) { this.reliability = reliability; }
        public String getZone() { return zone; }
        public void setZone(String zone) { this.zone = zone; }
    }

    public static class AcousticSensorData {
        private double decibels;
        private boolean unusualSound;
        private String classification; // Ambient | Elevated | Impulsive | Sustained Anomaly
        private String status;
        private double reliability;

        public AcousticSensorData() {}

        public AcousticSensorData(double decibels, boolean unusualSound, String classification, String status, double reliability) {
            this.decibels = decibels;
            this.unusualSound = unusualSound;
            this.classification = classification;
            this.status = status;
            this.reliability = reliability;
        }

        public double getDecibels() { return decibels; }
        public void setDecibels(double decibels) { this.decibels = decibels; }
        public boolean isUnusualSound() { return unusualSound; }
        public void setUnusualSound(boolean unusualSound) { this.unusualSound = unusualSound; }
        public String getClassification() { return classification; }
        public void setClassification(String classification) { this.classification = classification; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public double getReliability() { return reliability; }
        public void setReliability(double reliability) { this.reliability = reliability; }
    }

    public static class VibrationSensorData {
        private int intensity;
        private boolean tamperingDetected;
        private String surface;
        private String status;
        private double reliability;

        public VibrationSensorData() {}

        public VibrationSensorData(int intensity, boolean tamperingDetected, String surface, String status, double reliability) {
            this.intensity = intensity;
            this.tamperingDetected = tamperingDetected;
            this.surface = surface;
            this.status = status;
            this.reliability = reliability;
        }

        public int getIntensity() { return intensity; }
        public void setIntensity(int intensity) { this.intensity = intensity; }
        public boolean isTamperingDetected() { return tamperingDetected; }
        public void setTamperingDetected(boolean tamperingDetected) { this.tamperingDetected = tamperingDetected; }
        public String getSurface() { return surface; }
        public void setSurface(String surface) { this.surface = surface; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public double getReliability() { return reliability; }
        public void setReliability(double reliability) { this.reliability = reliability; }
    }

    @Document(collection = "sensor_readings")
    public static class SensorReadingPayload {
        @Id
        private String id;
        private String submissionId;
        private String deviceId;
        private String zone;
        private String location;
        private String notes;
        private String timestamp;
        private String source; // MANUAL | esp32_hardware
        private String scenarioId; // manual | custom | esp32
        private String overallStatus; // Normal | Warning | Critical
        private PirSensorData pir;
        private AcousticSensorData acoustic;
        private VibrationSensorData vibration;

        public SensorReadingPayload() {}

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getSubmissionId() { return submissionId; }
        public void setSubmissionId(String submissionId) { this.submissionId = submissionId; }
        public String getDeviceId() { return deviceId; }
        public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
        public String getZone() { return zone; }
        public void setZone(String zone) { this.zone = zone; }
        public String getLocation() { return location; }
        public void setLocation(String location) { this.location = location; }
        public String getNotes() { return notes; }
        public void setNotes(String notes) { this.notes = notes; }
        public String getTimestamp() { return timestamp; }
        public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getScenarioId() { return scenarioId; }
        public void setScenarioId(String scenarioId) { this.scenarioId = scenarioId; }
        public String getOverallStatus() { return overallStatus; }
        public void setOverallStatus(String overallStatus) { this.overallStatus = overallStatus; }
        public PirSensorData getPir() { return pir; }
        public void setPir(PirSensorData pir) { this.pir = pir; }
        public AcousticSensorData getAcoustic() { return acoustic; }
        public void setAcoustic(AcousticSensorData acoustic) { this.acoustic = acoustic; }
        public VibrationSensorData getVibration() { return vibration; }
        public void setVibration(VibrationSensorData vibration) { this.vibration = vibration; }
    }
}
