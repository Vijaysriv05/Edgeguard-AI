package com.edgeguard.model;

import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.mapping.Document;

import java.util.List;

public class BiometricAndReportModels {

    @Document(collection = "face_profiles")
    public static class FaceProfileRecord {
        @Id
        private String id;
        private String userId;
        private String fullName;
        private String role = "Authorized User";
        private String department = "Security Operations";
        private boolean authorized = true;
        private boolean consentGiven;
        private String consentTimestamp;
        private String enrolledBy;
        private String enrolledAt;
        private int descriptorLength = 128;
        private boolean active = true;
        private List<Double> descriptor;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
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
        public String getConsentTimestamp() { return consentTimestamp; }
        public void setConsentTimestamp(String consentTimestamp) { this.consentTimestamp = consentTimestamp; }
        public String getEnrolledBy() { return enrolledBy; }
        public void setEnrolledBy(String enrolledBy) { this.enrolledBy = enrolledBy; }
        public String getEnrolledAt() { return enrolledAt; }
        public void setEnrolledAt(String enrolledAt) { this.enrolledAt = enrolledAt; }
        public int getDescriptorLength() { return descriptorLength; }
        public void setDescriptorLength(int descriptorLength) { this.descriptorLength = descriptorLength; }
        public boolean isActive() { return active; }
        public void setActive(boolean active) { this.active = active; }
        public List<Double> getDescriptor() { return descriptor; }
        public void setDescriptor(List<Double> descriptor) { this.descriptor = descriptor; }
    }

    @Document(collection = "access_attempts")
    public static class AccessAttemptRecord {
        @Id
        private String id;
        private String attemptCode;
        private String timestamp;
        private String securityZone;
        private String verificationMethod; // FACE_LIVENESS | QR_FALLBACK | MANUAL_OVERRIDE
        private String cameraPermission; // GRANTED | DENIED
        private boolean faceDetected;
        private int faceCount;
        private String imageQuality; // GOOD | POOR_LIGHTING | PARTIAL_FACE | UNAVAILABLE
        private int lightingScore;
        private String matchedUserId;
        private String matchedUserName;
        private int similarityScore;
        private Double euclideanDistance;
        private int thresholdUsed;
        private String faceOutcome;
        private boolean eyeRegionDetected;
        private int blinkCount;
        private int requiredBlinks;
        private String livenessStatus; // Passed | Failed | Unable to determine
        private String accessDecision; // Access Granted | Access Denied | Manual Verification Required
        private String explanation;
        private String recommendedAction;
        private String qrToken;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getAttemptCode() { return attemptCode; }
        public void setAttemptCode(String attemptCode) { this.attemptCode = attemptCode; }
        public String getTimestamp() { return timestamp; }
        public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
        public String getSecurityZone() { return securityZone; }
        public void setSecurityZone(String securityZone) { this.securityZone = securityZone; }
        public String getVerificationMethod() { return verificationMethod; }
        public void setVerificationMethod(String verificationMethod) { this.verificationMethod = verificationMethod; }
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
        public String getMatchedUserId() { return matchedUserId; }
        public void setMatchedUserId(String matchedUserId) { this.matchedUserId = matchedUserId; }
        public String getMatchedUserName() { return matchedUserName; }
        public void setMatchedUserName(String matchedUserName) { this.matchedUserName = matchedUserName; }
        public int getSimilarityScore() { return similarityScore; }
        public void setSimilarityScore(int similarityScore) { this.similarityScore = similarityScore; }
        public Double getEuclideanDistance() { return euclideanDistance; }
        public void setEuclideanDistance(Double euclideanDistance) { this.euclideanDistance = euclideanDistance; }
        public int getThresholdUsed() { return thresholdUsed; }
        public void setThresholdUsed(int thresholdUsed) { this.thresholdUsed = thresholdUsed; }
        public String getFaceOutcome() { return faceOutcome; }
        public void setFaceOutcome(String faceOutcome) { this.faceOutcome = faceOutcome; }
        public boolean isEyeRegionDetected() { return eyeRegionDetected; }
        public void setEyeRegionDetected(boolean eyeRegionDetected) { this.eyeRegionDetected = eyeRegionDetected; }
        public int getBlinkCount() { return blinkCount; }
        public void setBlinkCount(int blinkCount) { this.blinkCount = blinkCount; }
        public int getRequiredBlinks() { return requiredBlinks; }
        public void setRequiredBlinks(int requiredBlinks) { this.requiredBlinks = requiredBlinks; }
        public String getLivenessStatus() { return livenessStatus; }
        public void setLivenessStatus(String livenessStatus) { this.livenessStatus = livenessStatus; }
        public String getAccessDecision() { return accessDecision; }
        public void setAccessDecision(String accessDecision) { this.accessDecision = accessDecision; }
        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }
        public String getRecommendedAction() { return recommendedAction; }
        public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
        public String getQrToken() { return qrToken; }
        public void setQrToken(String qrToken) { this.qrToken = qrToken; }
    }

    @Document(collection = "liveness_checks")
    public static class LivenessCheckRecord {
        @Id
        private String id;
        private String checkCode;
        private String timestamp;
        private String securityZone;
        private boolean faceDetected;
        private boolean eyeRegionDetected;
        private int blinkCount;
        private int requiredBlinks;
        private double avgEarOpen;
        private double minEarBlink;
        private String livenessStatus;
        private int lightingScore;
        private String explanation;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getCheckCode() { return checkCode; }
        public void setCheckCode(String checkCode) { this.checkCode = checkCode; }
        public String getTimestamp() { return timestamp; }
        public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
        public String getSecurityZone() { return securityZone; }
        public void setSecurityZone(String securityZone) { this.securityZone = securityZone; }
        public boolean isFaceDetected() { return faceDetected; }
        public void setFaceDetected(boolean faceDetected) { this.faceDetected = faceDetected; }
        public boolean isEyeRegionDetected() { return eyeRegionDetected; }
        public void setEyeRegionDetected(boolean eyeRegionDetected) { this.eyeRegionDetected = eyeRegionDetected; }
        public int getBlinkCount() { return blinkCount; }
        public void setBlinkCount(int blinkCount) { this.blinkCount = blinkCount; }
        public int getRequiredBlinks() { return requiredBlinks; }
        public void setRequiredBlinks(int requiredBlinks) { this.requiredBlinks = requiredBlinks; }
        public double getAvgEarOpen() { return avgEarOpen; }
        public void setAvgEarOpen(double avgEarOpen) { this.avgEarOpen = avgEarOpen; }
        public double getMinEarBlink() { return minEarBlink; }
        public void setMinEarBlink(double minEarBlink) { this.minEarBlink = minEarBlink; }
        public String getLivenessStatus() { return livenessStatus; }
        public void setLivenessStatus(String livenessStatus) { this.livenessStatus = livenessStatus; }
        public int getLightingScore() { return lightingScore; }
        public void setLightingScore(int lightingScore) { this.lightingScore = lightingScore; }
        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }
    }

    @Document(collection = "security_reports")
    public static class SecurityReportRecord {
        @Id
        private String id;
        private String reportCode;
        private String reportType; // SENSOR_FUSION | ACCESS_CONTROL | COMBINED
        private String timestamp;
        private String securityZone;
        private String location;
        private String sourceRefId;
        private String sourceRefCode;
        private Object sensorReadingsSummary;
        private Object sensorAvailability;
        private Object individualSensorAnalysis;
        private String fusionResult;
        private Integer threatScore;
        private String threatClassification;
        private String faceVerificationResult;
        private String matchedUserName;
        private Integer similarityScore;
        private String eyeLivenessResult;
        private Integer blinkCount;
        private String accessDecision;
        private String explanation;
        private String recommendedAction;

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getReportCode() { return reportCode; }
        public void setReportCode(String reportCode) { this.reportCode = reportCode; }
        public String getReportType() { return reportType; }
        public void setReportType(String reportType) { this.reportType = reportType; }
        public String getTimestamp() { return timestamp; }
        public void setTimestamp(String timestamp) { this.timestamp = timestamp; }
        public String getSecurityZone() { return securityZone; }
        public void setSecurityZone(String securityZone) { this.securityZone = securityZone; }
        public String getLocation() { return location; }
        public void setLocation(String location) { this.location = location; }
        public String getSourceRefId() { return sourceRefId; }
        public void setSourceRefId(String sourceRefId) { this.sourceRefId = sourceRefId; }
        public String getSourceRefCode() { return sourceRefCode; }
        public void setSourceRefCode(String sourceRefCode) { this.sourceRefCode = sourceRefCode; }
        public Object getSensorReadingsSummary() { return sensorReadingsSummary; }
        public void setSensorReadingsSummary(Object sensorReadingsSummary) { this.sensorReadingsSummary = sensorReadingsSummary; }
        public Object getSensorAvailability() { return sensorAvailability; }
        public void setSensorAvailability(Object sensorAvailability) { this.sensorAvailability = sensorAvailability; }
        public Object getIndividualSensorAnalysis() { return individualSensorAnalysis; }
        public void setIndividualSensorAnalysis(Object individualSensorAnalysis) { this.individualSensorAnalysis = individualSensorAnalysis; }
        public String getFusionResult() { return fusionResult; }
        public void setFusionResult(String fusionResult) { this.fusionResult = fusionResult; }
        public Integer getThreatScore() { return threatScore; }
        public void setThreatScore(Integer threatScore) { this.threatScore = threatScore; }
        public String getThreatClassification() { return threatClassification; }
        public void setThreatClassification(String threatClassification) { this.threatClassification = threatClassification; }
        public String getFaceVerificationResult() { return faceVerificationResult; }
        public void setFaceVerificationResult(String faceVerificationResult) { this.faceVerificationResult = faceVerificationResult; }
        public String getMatchedUserName() { return matchedUserName; }
        public void setMatchedUserName(String matchedUserName) { this.matchedUserName = matchedUserName; }
        public Integer getSimilarityScore() { return similarityScore; }
        public void setSimilarityScore(Integer similarityScore) { this.similarityScore = similarityScore; }
        public String getEyeLivenessResult() { return eyeLivenessResult; }
        public void setEyeLivenessResult(String eyeLivenessResult) { this.eyeLivenessResult = eyeLivenessResult; }
        public Integer getBlinkCount() { return blinkCount; }
        public void setBlinkCount(Integer blinkCount) { this.blinkCount = blinkCount; }
        public String getAccessDecision() { return accessDecision; }
        public void setAccessDecision(String accessDecision) { this.accessDecision = accessDecision; }
        public String getExplanation() { return explanation; }
        public void setExplanation(String explanation) { this.explanation = explanation; }
        public String getRecommendedAction() { return recommendedAction; }
        public void setRecommendedAction(String recommendedAction) { this.recommendedAction = recommendedAction; }
    }
}
