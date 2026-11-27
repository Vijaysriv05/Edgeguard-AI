package com.edgeguard.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;
import java.util.Map;

public class SecurityEventModels {

    public static class PipelineStageTrace {
        private int stage;
        private String name;
        private String status;
        private String summary;
        private Map<String, Object> metrics;

        public PipelineStageTrace() {}

        public PipelineStageTrace(int stage, String name, String status, String summary, Map<String, Object> metrics) {
            this.stage = stage;
            this.name = name;
            this.status = status;
            this.summary = summary;
            this.metrics = metrics;
        }

        public int getStage() { return stage; }
        public void setStage(int stage) { this.stage = stage; }
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getSummary() { return summary; }
        public void setSummary(String summary) { this.summary = summary; }
        public Map<String, Object> getMetrics() { return metrics; }
        public void setMetrics(Map<String, Object> metrics) { this.metrics = metrics; }
    }

    public static class SensorContribution {
        private String sensor;
        private String rawReading;
        private double normalizedFeature;
        private double reliabilityFactor;
        private double weightedScore;
        private int percentageShare;
        private boolean activated;
        private String status;

        public SensorContribution() {}

        public SensorContribution(
            String sensor,
            String rawReading,
            double normalizedFeature,
            double reliabilityFactor,
            double weightedScore,
            int percentageShare,
            boolean activated,
            String status
        ) {
            this.sensor = sensor;
            this.rawReading = rawReading;
            this.normalizedFeature = normalizedFeature;
            this.reliabilityFactor = reliabilityFactor;
            this.weightedScore = weightedScore;
            this.percentageShare = percentageShare;
            this.activated = activated;
            this.status = status;
        }

        public String getSensor() { return sensor; }
        public void setSensor(String sensor) { this.sensor = sensor; }
        public String getRawReading() { return rawReading; }
        public void setRawReading(String rawReading) { this.rawReading = rawReading; }
        public double getNormalizedFeature() { return normalizedFeature; }
        public void setNormalizedFeature(double normalizedFeature) { this.normalizedFeature = normalizedFeature; }
        public double getReliabilityFactor() { return reliabilityFactor; }
        public void setReliabilityFactor(double reliabilityFactor) { this.reliabilityFactor = reliabilityFactor; }
        public double getWeightedScore() { return weightedScore; }
        public void setWeightedScore(double weightedScore) { this.weightedScore = weightedScore; }
        public int getPercentageShare() { return percentageShare; }
        public void setPercentageShare(int percentageShare) { this.percentageShare = percentageShare; }
        public boolean isActivated() { return activated; }
        public void setActivated(boolean activated) { this.activated = activated; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
    }

    /**
     * Per-sensor deterministic threshold evaluation for each manual reading submission.
     */
    public static class SensorThresholdEvaluation {
        private String sensorKey; // pir | acoustic | vibration
        private String sensorName;
        private double enteredValue;
        private String unit;
        private String timestamp;
        private String channelHealth; // online | degraded | offline
        private String status; // Normal | Warning | Critical | Offline
        private double warningThreshold;
        private double criticalThreshold;
        private String analysis;
        private String recommendedAction;

        public SensorThresholdEvaluation() {}

        public String getSensorKey() { return sensorKey; }
        public void setSensorKey(String sensorKey) { this.sensorKey = sensorKey; }
        public String getSensorName() { return sensorName; }
        public void setSensorName(String sensorName) { this.sensorName = sensorName; }
        public double getEnteredValue() { return enteredValue; }
        public void setEnteredValue(double enteredValue) { this.enteredValue = enteredValue; }
        public String getUnit() { return unit; }
        public void setUnit(String unit) { this.unit = unit; }
        public String getTimestamp() { return timestamp; }
        public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
        public String getChannelHealth() { return channelHealth; }
        public void setChannelHealth(String channelHealth) { this.channelHealth = channelHealth; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public double getWarningThreshold() { return warningThreshold; }
        public void setWarningThreshold(double warningThreshold) { this.warningThreshold = warningThreshold; }
        public double getCriticalThreshold() { return criticalThreshold; }
        public void setCriticalThreshold(double criticalThreshold) { this.criticalThreshold = criticalThreshold; }
        public String getAnalysis() { return analysis; }
        public void setAnalysis(String analysis) { this.analysis = analysis; }
        public String getRecommendedAction() { return recommendedAction; }
        public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
    }

    public static class FusionAnalysisResult {
        private int threatScore;
        private String classification; // Safe | Low Risk | Suspicious | Critical
        private String overallStatus; // Normal | Warning | Critical
        private int confidence;
        private String confidenceNote = "Heuristic algorithmic confidence score based on sensor health and multi-channel agreement (not a calibrated statistical probability).";
        private int activeSensorCount;
        private int healthySensorCount;
        private double temporalCorrelationFactor;
        private boolean correlatedWithinWindow;
        private boolean falseAlarmDamped;
        private String dampingReason;
        private List<SensorThresholdEvaluation> sensorEvaluations;
        private List<SensorContribution> contributions;
        private List<String> evidence;
        private String explanation;
        private String recommendedAction;
        private List<PipelineStageTrace> pipelineTrace;
        private String analyzedAt;

        public FusionAnalysisResult() {}

        public int getThreatScore() { return threatScore; }
        public void setThreatScore(int threatScore) { this.threatScore = threatScore; }
        public String getClassification() { return classification; }
        public void setClassification(String classification) { this.classification = classification; }
        public String getOverallStatus() { return overallStatus; }
        public void setOverallStatus(String overallStatus) { this.overallStatus = overallStatus; }
        public int getConfidence() { return confidence; }
        public void setConfidence(int confidence) { this.confidence = confidence; }
        public String getConfidenceNote() { return confidenceNote; }
        public void setConfidenceNote(String confidenceNote) { this.confidenceNote = confidenceNote; }
        public int getActiveSensorCount() { return activeSensorCount; }
        public void setActiveSensorCount(int activeSensorCount) { this.activeSensorCount = activeSensorCount; }
        public int getHealthySensorCount() { return healthySensorCount; }
        public void setHealthySensorCount(int healthySensorCount) { this.healthySensorCount = healthySensorCount; }
        public double getTemporalCorrelationFactor() { return temporalCorrelationFactor; }
        public void setTemporalCorrelationFactor(double temporalCorrelationFactor) { this.temporalCorrelationFactor = temporalCorrelationFactor; }
        public boolean isCorrelatedWithinWindow() { return correlatedWithinWindow; }
        public void setCorrelatedWithinWindow(boolean correlatedWithinWindow) { this.correlatedWithinWindow = correlatedWithinWindow; }
        public boolean isFalseAlarmDamped() { return falseAlarmDamped; }
        public void setFalseAlarmDamped(boolean falseAlarmDamped) { this.falseAlarmDamped = falseAlarmDamped; }
        public String getDampingReason() { return dampingReason; }
        public void setDampingReason(String dampingReason) { this.dampingReason = dampingReason; }
        public List<SensorThresholdEvaluation> getSensorEvaluations() { return sensorEvaluations; }
        public void setSensorEvaluations(List<SensorThresholdEvaluation> sensorEvaluations) { this.sensorEvaluations = sensorEvaluations; }
        public List<SensorContribution> getContributions() { return contributions; }
        public void setContributions(List<SensorContribution> contributions) { this.contributions = contributions; }
        public List<String> getEvidence() { return evidence; }
        public void setEvidence(List<String> evidence) { this.evidence = evidence; }
        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }
        public String getRecommendedAction() { return recommendedAction; }
        public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
        public List<PipelineStageTrace> getPipelineTrace() { return pipelineTrace; }
        public void setPipelineTrace(List<PipelineStageTrace> pipelineTrace) { this.pipelineTrace = pipelineTrace; }
        public String getAnalyzedAt() { return analyzedAt; }
        public void setAnalyzedAt(String analyzedAt) { this.analyzedAt = analyzedAt; }
    }

    @Document(collection = "security_events")
    public static class SecurityEventRecord {
        @Id
        private String id;
        private String eventCode;
        private String submissionId;
        private String deviceId;
        private String timestamp;
        private String scenarioId;
        private String source; // MANUAL | esp32_hardware
        private String overallStatus; // Normal | Warning | Critical
        private SensorModels.SensorReadingPayload reading;
        private FusionAnalysisResult analysis;
        private String status;
        private String aiBriefing;

        public SecurityEventRecord() {}

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getEventCode() { return eventCode; }
        public void setEventCode(String eventCode) { this.eventCode = eventCode; }
        public String getSubmissionId() { return submissionId; }
        public void setSubmissionId(String submissionId) { this.submissionId = submissionId; }
        public String getDeviceId() { return deviceId; }
        public void setDeviceId(String deviceId) { this.deviceId = deviceId; }
        public String getTimestamp() { return timestamp; }
        public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
        public String getScenarioId() { return scenarioId; }
        public void setScenarioId(String scenarioId) { this.scenarioId = scenarioId; }
        public String getSource() { return source; }
        public void setSource(String source) { this.source = source; }
        public String getOverallStatus() { return overallStatus; }
        public void setOverallStatus(String overallStatus) { this.overallStatus = overallStatus; }
        public SensorModels.SensorReadingPayload getReading() { return reading; }
        public void setReading(SensorModels.SensorReadingPayload reading) { this.reading = reading; }
        public FusionAnalysisResult getAnalysis() { return analysis; }
        public void setAnalysis(FusionAnalysisResult analysis) { this.analysis = analysis; }
        public String getStatus() { return status; }
        public void setStatus(String status) { this.status = status; }
        public String getAiBriefing() { return aiBriefing; }
        public void setAiBriefing(String aiBriefing) { this.aiBriefing = aiBriefing; }
    }
}
