package com.edgeguard.service;

import com.edgeguard.model.AlertAndSettingsModels.SensorThresholdsConfig;
import com.edgeguard.model.AlertAndSettingsModels.SystemSettings;
import com.edgeguard.model.SecurityEventModels.*;
import com.edgeguard.model.SensorModels.SensorReadingPayload;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.*;

/**
 * Deterministic, explainable Multimodal Sensor-Fusion & Per-Sensor Threshold Engine.
 * Strictly evaluates actual submitted sensor readings against configurable thresholds.
 */
@Service
public class MultimodalFusionService {

    public FusionAnalysisResult analyze(
        SensorReadingPayload current,
        List<SensorReadingPayload> recentBuffer,
        SystemSettings settings
    ) {
        String analyzedAt = Instant.now().toString();
        SensorThresholdsConfig sensorThresholds = settings.getSensorThresholds() != null
            ? settings.getSensorThresholds()
            : new SensorThresholdsConfig();

        long windowMs = Math.max(3, settings.getTemporalWindowSec()) * 1000L;
        long currentTs = Instant.parse(current.getTimestamp()).toEpochMilli();

        List<SensorReadingPayload> windowReadings = new ArrayList<>();
        for (SensorReadingPayload r : recentBuffer) {
            if (r.getId() != null && r.getId().equals(current.getId())) continue;
            long ts = Instant.parse(r.getTimestamp()).toEpochMilli();
            long diff = currentTs - ts;
            if (diff >= 0 && diff <= windowMs) {
                windowReadings.add(r);
            }
        }

        // Stage 1 & 2: Collection & Feature Extraction
        boolean pirHealthy = !"offline".equalsIgnoreCase(current.getPir().getStatus());
        boolean acHealthy = !"offline".equalsIgnoreCase(current.getAcoustic().getStatus());
        boolean vibHealthy = !"offline".equalsIgnoreCase(current.getVibration().getStatus());

        int pirRaw = pirHealthy ? clampInt(current.getPir().getIntensity(), 0, 100) : 0;
        double pirWarn = sensorThresholds.getPirWarningMin();
        double pirCrit = sensorThresholds.getPirCriticalMin();
        double pirNorm = pirHealthy ? normalizeToRange(pirRaw, pirWarn * 0.35, Math.max(pirCrit + 15.0, 95.0)) : 0.0;
        boolean pirActivated = pirHealthy && (current.getPir().isMotionDetected() || pirRaw >= pirWarn);

        double acDb = acHealthy ? clampDouble(current.getAcoustic().getDecibels(), 0.0, 140.0) : 0.0;
        double acWarn = sensorThresholds.getAcousticWarningMin();
        double acCrit = sensorThresholds.getAcousticCriticalMin();
        double acNorm = acHealthy ? normalizeToRange(acDb, Math.max(30.0, acWarn - 12.0), Math.max(acCrit + 18.0, 100.0)) : 0.0;
        boolean acActivated = acHealthy && (current.getAcoustic().isUnusualSound() || acDb >= acWarn);

        int vibRaw = vibHealthy ? clampInt(current.getVibration().getIntensity(), 0, 100) : 0;
        double vibWarn = sensorThresholds.getVibrationWarningMin();
        double vibCrit = sensorThresholds.getVibrationCriticalMin();
        double vibNorm = vibHealthy ? normalizeToRange(vibRaw, vibWarn * 0.35, Math.max(vibCrit + 15.0, 95.0)) : 0.0;
        boolean vibActivated = vibHealthy && (current.getVibration().isTamperingDetected() || vibRaw >= vibWarn);

        int healthySensorCount = (pirHealthy ? 1 : 0) + (acHealthy ? 1 : 0) + (vibHealthy ? 1 : 0);

        // Per-sensor deterministic threshold evaluations
        SensorThresholdEvaluation pirEval = evaluateSensor(
            "pir", "PIR Motion Sensor", pirRaw, "%", current.getTimestamp(),
            current.getPir().getStatus(), pirWarn, pirCrit,
            "PIR motion within baseline ambient limits (< " + round1(pirWarn) + "%).",
            "Moderate motion detected in " + current.getPir().getZone() + " (>= " + round1(pirWarn) + "% Warning threshold).",
            "High-intensity thermal movement detected in " + current.getPir().getZone() + " (>= " + round1(pirCrit) + "% Critical threshold).",
            "Continue passive perimeter monitoring.",
            "Verify zone occupancy and correlate with acoustic/vibration channels.",
            "Trigger immediate visual/perimeter verification for sustained movement."
        );

        SensorThresholdEvaluation acEval = evaluateSensor(
            "acoustic", "Acoustic Sound Sensor", round1(acDb), "dB", current.getTimestamp(),
            current.getAcoustic().getStatus(), acWarn, acCrit,
            "Sound pressure is within quiet ambient baseline (< " + round1(acWarn) + " dB).",
            "Elevated acoustic energy detected (>= " + round1(acWarn) + " dB Warning threshold).",
            "Severe acoustic spike/impact detected (>= " + round1(acCrit) + " dB Critical threshold).",
            "No acoustic intervention required.",
            "Monitor for sustained noise or corroborating motion/vibration.",
            "Inspect source of high-decibel impact or glass-break/prying sound immediately."
        );

        SensorThresholdEvaluation vibEval = evaluateSensor(
            "vibration", "Piezo Vibration Sensor", vibRaw, "%", current.getTimestamp(),
            current.getVibration().getStatus(), vibWarn, vibCrit,
            "Structural frame vibration nominal (< " + round1(vibWarn) + "%).",
            "Elevated structural vibration on " + current.getVibration().getSurface() + " (>= " + round1(vibWarn) + "% Warning threshold).",
            "Severe tampering/impact vibration on " + current.getVibration().getSurface() + " (>= " + round1(vibCrit) + "% Critical threshold).",
            "No structural inspection needed.",
            "Check door/window latch for authorized entry or mechanical disturbance.",
            "Inspect entry barrier immediately for forced-entry tampering."
        );

        List<SensorThresholdEvaluation> sensorEvaluations = List.of(pirEval, acEval, vibEval);

        PipelineStageTrace stage1 = new PipelineStageTrace(
            1,
            "Sensor Data Collection",
            healthySensorCount == 3 ? "completed" : "degraded",
            "Collected manual/edge telemetry from " + healthySensorCount + "/3 active sensor channels.",
            Map.of(
                "pirIntensity", pirHealthy ? pirRaw + "%" : "OFFLINE",
                "acousticDb", acHealthy ? round1(acDb) + " dB" : "OFFLINE",
                "vibrationIntensity", vibHealthy ? vibRaw + "%" : "OFFLINE"
            )
        );

        PipelineStageTrace stage2 = new PipelineStageTrace(
            2,
            "Feature Extraction",
            "completed",
            "Normalized entered physical values against configured sensor thresholds into [0, 1] feature vectors.",
            Map.of(
                "pirFeature", round3(pirNorm),
                "acousticFeature", round3(acNorm),
                "vibrationFeature", round3(vibNorm)
            )
        );

        // Stage 3: Sensor Reliability Assessment
        double rPir = pirHealthy ? clampDouble(settings.getSensorReliability().getPir() * current.getPir().getReliability() * statusPenalty(current.getPir().getStatus()), 0.1, 1.0) : 0.0;
        double rAc = acHealthy ? clampDouble(settings.getSensorReliability().getAcoustic() * current.getAcoustic().getReliability() * statusPenalty(current.getAcoustic().getStatus()), 0.1, 1.0) : 0.0;
        double rVib = vibHealthy ? clampDouble(settings.getSensorReliability().getVibration() * current.getVibration().getReliability() * statusPenalty(current.getVibration().getStatus()), 0.1, 1.0) : 0.0;

        double effPir = 0.36 * rPir;
        double effAc = 0.30 * rAc;
        double effVib = 0.34 * rVib;
        double effSum = effPir + effAc + effVib;

        double wPir = effSum > 0 ? effPir / effSum : 0.0;
        double wAc = effSum > 0 ? effAc / effSum : 0.0;
        double wVib = effSum > 0 ? effVib / effSum : 0.0;

        boolean anyDegraded = "degraded".equalsIgnoreCase(current.getPir().getStatus())
            || "degraded".equalsIgnoreCase(current.getAcoustic().getStatus())
            || "degraded".equalsIgnoreCase(current.getVibration().getStatus());

        PipelineStageTrace stage3 = new PipelineStageTrace(
            3,
            "Sensor Reliability Assessment",
            (healthySensorCount == 3 && !anyDegraded) ? "completed" : "degraded",
            healthySensorCount < 3
                ? "Fault tolerance active: " + (3 - healthySensorCount) + " offline sensor(s) excluded; weights redistributed."
                : "All 3 modalities verified online; adaptive reliability weights applied.",
            Map.of(
                "pirWeight", round2(wPir),
                "acousticWeight", round2(wAc),
                "vibrationWeight", round2(wVib),
                "healthySensors", healthySensorCount
            )
        );

        // Stage 4: Temporal Correlation
        int recentPirHits = 0, recentAcHits = 0, recentVibHits = 0;
        for (SensorReadingPayload r : windowReadings) {
            if (!"offline".equalsIgnoreCase(r.getPir().getStatus()) && (r.getPir().isMotionDetected() || r.getPir().getIntensity() >= pirWarn)) {
                recentPirHits++;
            }
            if (!"offline".equalsIgnoreCase(r.getAcoustic().getStatus()) && (r.getAcoustic().isUnusualSound() || r.getAcoustic().getDecibels() >= acWarn)) {
                recentAcHits++;
            }
            if (!"offline".equalsIgnoreCase(r.getVibration().getStatus()) && (r.getVibration().isTamperingDetected() || r.getVibration().getIntensity() >= vibWarn)) {
                recentVibHits++;
            }
        }

        boolean pirCoincident = pirActivated || recentPirHits > 0;
        boolean acCoincident = acActivated || recentAcHits > 0;
        boolean vibCoincident = vibActivated || recentVibHits > 0;

        int activeSensorCount = (pirActivated ? 1 : 0) + (acActivated ? 1 : 0) + (vibActivated ? 1 : 0);
        int windowCoincidentModalities = (pirCoincident ? 1 : 0) + (acCoincident ? 1 : 0) + (vibCoincident ? 1 : 0);

        double persistenceScore = Math.min(1.0, (recentPirHits + recentAcHits + recentVibHits) / 6.0);
        double crossModalRatio = windowCoincidentModalities / 3.0;
        double temporalCorrelationFactor = round3(Math.min(1.0, crossModalRatio * 0.65 + persistenceScore * 0.35));
        boolean correlatedWithinWindow = activeSensorCount >= 2 || (activeSensorCount >= 1 && windowCoincidentModalities >= 2);

        PipelineStageTrace stage4 = new PipelineStageTrace(
            4,
            "Temporal Correlation",
            "completed",
            "Evaluated " + windowReadings.size() + " prior stored sample(s) inside " + settings.getTemporalWindowSec() + "s window; " + windowCoincidentModalities + "/3 modalities active.",
            Map.of(
                "windowSec", settings.getTemporalWindowSec(),
                "windowSamples", windowReadings.size(),
                "coincidentModalities", windowCoincidentModalities,
                "correlationFactor", temporalCorrelationFactor
            )
        );

        // Stage 5 & 6: Multimodal Sensor Fusion & False-Alarm Damping
        double pirPoints = pirNorm * wPir * 78.0;
        double acPoints = acNorm * wAc * 78.0;
        double vibPoints = vibNorm * wVib * 78.0;

        double synergyBonus = 0.0;
        if (activeSensorCount == 3) {
            synergyBonus = 18.0 + temporalCorrelationFactor * 8.0;
        } else if (activeSensorCount == 2) {
            synergyBonus = 9.0 + temporalCorrelationFactor * 5.0;
        } else if (correlatedWithinWindow) {
            synergyBonus = 5.0 + temporalCorrelationFactor * 4.0;
        }

        double activatedNormSum = (pirActivated ? pirNorm * wPir : 0.0)
            + (acActivated ? acNorm * wAc : 0.0)
            + (vibActivated ? vibNorm * wVib : 0.0);

        if (synergyBonus > 0.0 && activatedNormSum > 0.0) {
            if (pirActivated) pirPoints += synergyBonus * ((pirNorm * wPir) / activatedNormSum);
            if (acActivated) acPoints += synergyBonus * ((acNorm * wAc) / activatedNormSum);
            if (vibActivated) vibPoints += synergyBonus * ((vibNorm * wVib) / activatedNormSum);
        }

        double rawScore = pirPoints + acPoints + vibPoints;
        boolean falseAlarmDamped = false;
        String dampingReason = null;

        if (activeSensorCount == 1 && healthySensorCount >= 2) {
            double dominantNorm = pirActivated ? pirNorm : (acActivated ? acNorm : vibNorm);
            if (dominantNorm >= 0.45) {
                double targetLowRisk = Math.round(
                    settings.getThresholds().getSafeMax() + 4.0
                        + dominantNorm * (settings.getThresholds().getLowRiskMax() - settings.getThresholds().getSafeMax() - 8.0)
                );
                double scale = rawScore > 0 ? targetLowRisk / rawScore : 1.0;
                pirPoints *= scale;
                acPoints *= scale;
                vibPoints *= scale;
                rawScore = targetLowRisk;
                falseAlarmDamped = true;
                dampingReason = acActivated
                    ? "Single-modality acoustic spike without corroborating PIR motion or structural vibration — damped to suppress environmental false alarm."
                    : (pirActivated
                    ? "Isolated motion detection without acoustic or vibration corroboration — damped pending multimodal confirmation."
                    : "Isolated vibration impulse without motion or acoustic corroboration — damped to prevent wind/settling false alarm.");
            }
        }

        if (pirActivated && vibActivated && !acActivated && acHealthy && acDb < acWarn && vibRaw < vibCrit && pirRaw < pirCrit) {
            double capAuthorized = Math.min(rawScore, Math.max(30.0, settings.getThresholds().getLowRiskMax() - 4.0));
            if (rawScore > capAuthorized) {
                double scale = capAuthorized / rawScore;
                pirPoints *= scale;
                acPoints *= scale;
                vibPoints *= scale;
                rawScore = capAuthorized;
                falseAlarmDamped = true;
                dampingReason = "Motion and moderate door vibration occurred with normal surrounding acoustics (<" + round1(acWarn) + " dB) — consistent with authorized entry.";
            }
        }

        int threatScore = clampInt((int) Math.round(rawScore), 0, 100);
        double totalContrib = pirPoints + acPoints + vibPoints;

        List<SensorContribution> contributions = List.of(
            new SensorContribution(
                "PIR Motion",
                pirHealthy ? pirRaw + "% (" + pirEval.getStatus() + ")" : "Offline",
                round2(pirNorm),
                round2(rPir),
                round1(pirPoints),
                totalContrib > 0 ? (int) Math.round((pirPoints / totalContrib) * 100.0) : 0,
                pirActivated,
                current.getPir().getStatus()
            ),
            new SensorContribution(
                "Acoustic",
                acHealthy ? round1(acDb) + " dB (" + acEval.getStatus() + ")" : "Offline",
                round2(acNorm),
                round2(rAc),
                round1(acPoints),
                totalContrib > 0 ? (int) Math.round((acPoints / totalContrib) * 100.0) : 0,
                acActivated,
                current.getAcoustic().getStatus()
            ),
            new SensorContribution(
                "Piezo Vibration",
                vibHealthy ? vibRaw + "% (" + vibEval.getStatus() + ")" : "Offline",
                round2(vibNorm),
                round2(rVib),
                round1(vibPoints),
                totalContrib > 0 ? (int) Math.round((vibPoints / totalContrib) * 100.0) : 0,
                vibActivated,
                current.getVibration().getStatus()
            )
        );

        // Stage 7: Classification & Operational Status (Normal / Warning / Critical)
        String classification;
        if (threatScore <= settings.getThresholds().getSafeMax()) {
            classification = "Safe";
        } else if (threatScore <= settings.getThresholds().getLowRiskMax()) {
            classification = "Low Risk";
        } else if (threatScore <= settings.getThresholds().getSuspiciousMax()) {
            classification = "Suspicious";
        } else {
            classification = "Critical";
        }

        long criticalChannelCount = sensorEvaluations.stream().filter(s -> "Critical".equals(s.getStatus())).count();
        long warningChannelCount = sensorEvaluations.stream().filter(s -> "Warning".equals(s.getStatus())).count();

        String overallStatus;
        if ("Critical".equals(classification) || criticalChannelCount >= 2) {
            overallStatus = "Critical";
        } else if ("Suspicious".equals(classification) || "Low Risk".equals(classification) || criticalChannelCount >= 1 || warningChannelCount >= 1) {
            overallStatus = "Warning";
        } else {
            overallStatus = "Normal";
        }

        double avgReliability = healthySensorCount > 0 ? (rPir + rAc + rVib) / healthySensorCount : 0.0;
        int agreementBonus = (activeSensorCount == 0 || activeSensorCount >= 2) ? 12 : -10;
        double healthFactor = (healthySensorCount / 3.0) * 100.0;
        int confidence = clampInt((int) Math.round(healthFactor * 0.45 + avgReliability * 45.0 + agreementBonus), 25, 99);

        List<String> evidence = new ArrayList<>();
        if (!pirHealthy || !acHealthy || !vibHealthy) {
            evidence.add("Offline sensor channel detected — reliability weight redistributed across healthy modalities.");
        }
        evidence.add(pirEval.getAnalysis());
        evidence.add(acEval.getAnalysis());
        evidence.add(vibEval.getAnalysis());
        if (correlatedWithinWindow) {
            evidence.add(windowCoincidentModalities + " independent sensor modalities correlated within the " + settings.getTemporalWindowSec() + "s temporal window.");
        }
        if (dampingReason != null) {
            evidence.add(dampingReason);
        }

        String explanation;
        String recommendedAction;
        if ("Critical".equals(overallStatus)) {
            explanation = "Critical status detected (Threat Score " + threatScore + "/100): PIR Motion (" + pirRaw + "%), Acoustic (" + round1(acDb) + " dB), and Piezo Vibration (" + vibRaw + "%) exceeded critical security thresholds.";
            recommendedAction = "Trigger critical alarm & warning LEDs, secure perimeter access immediately, and verify physical entry zone.";
        } else if ("Warning".equals(overallStatus)) {
            explanation = falseAlarmDamped
                ? "Warning status (Threat Score " + threatScore + "/100): " + dampingReason
                : "Warning status classified (Threat Score " + threatScore + "/100): " + (warningChannelCount + criticalChannelCount) + " sensor channel(s) exceeded configured warning thresholds (" + pirRaw + "% PIR, " + round1(acDb) + " dB Acoustic, " + vibRaw + "% Vibration).";
            recommendedAction = "Monitor perimeter feed closely, activate warning indicator, and inspect zone if additional sensors escalate.";
        } else {
            explanation = "All active sensors are within Normal operating thresholds (Threat Score " + threatScore + "/100; PIR " + pirRaw + "%, Acoustic " + round1(acDb) + " dB, Vibration " + vibRaw + "%).";
            recommendedAction = "No action required. Maintain standard monitoring posture.";
        }

        PipelineStageTrace stage5 = new PipelineStageTrace(5, "Multimodal Sensor Fusion", "completed",
            falseAlarmDamped ? "Applied single-modality / authorized-entry false-alarm damping." : "Fused " + activeSensorCount + " active sensor channels with " + round1(synergyBonus) + " pts temporal synergy.",
            Map.of("synergyBonus", round1(synergyBonus), "falseAlarmDamped", falseAlarmDamped));

        PipelineStageTrace stage6 = new PipelineStageTrace(6, "Threat Score Calculation", "completed",
            "Computed bounded threat score " + threatScore + "/100 with " + confidence + "% confidence.",
            Map.of("threatScore", threatScore, "confidence", confidence + "%"));

        PipelineStageTrace stage7 = new PipelineStageTrace(7, "Threshold & Status Classification", "completed",
            "Classified overall status as " + overallStatus + " (" + classification + ", score " + threatScore + ").",
            Map.of("overallStatus", overallStatus, "classification", classification));

        boolean willAlert = ("Critical".equals(overallStatus) && settings.getAlerts().isAutoGenerateOnCritical())
            || ("Warning".equals(overallStatus) && ("Suspicious".equals(classification) || criticalChannelCount >= 1) && settings.getAlerts().isAutoGenerateOnSuspicious());

        PipelineStageTrace stage8 = new PipelineStageTrace(8, "Security Alert Generation", "completed",
            willAlert ? "Generated " + overallStatus + " alert with simulated actuators." : "Within acceptable bounds; no alert escalated.",
            Map.of("alertTriggered", willAlert));

        PipelineStageTrace stage9 = new PipelineStageTrace(9, "MongoDB Atlas Storage", "completed",
            "Prepared manual sensor reading, threshold evaluation, and fusion record for edgeguard persistence.",
            Map.of("source", current.getSource() != null ? current.getSource() : "MANUAL"));

        FusionAnalysisResult result = new FusionAnalysisResult();
        result.setThreatScore(threatScore);
        result.setClassification(classification);
        result.setOverallStatus(overallStatus);
        result.setConfidence(confidence);
        result.setActiveSensorCount(activeSensorCount);
        result.setHealthySensorCount(healthySensorCount);
        result.setTemporalCorrelationFactor(temporalCorrelationFactor);
        result.setCorrelatedWithinWindow(correlatedWithinWindow);
        result.setFalseAlarmDamped(falseAlarmDamped);
        result.setDampingReason(dampingReason);
        result.setSensorEvaluations(sensorEvaluations);
        result.setContributions(contributions);
        result.setEvidence(evidence);
        result.setExplanation(explanation);
        result.setRecommendedAction(recommendedAction);
        result.setPipelineTrace(List.of(stage1, stage2, stage3, stage4, stage5, stage6, stage7, stage8, stage9));
        result.setAnalyzedAt(analyzedAt);
        return result;
    }

    private SensorThresholdEvaluation evaluateSensor(
        String key, String name, double value, String unit, String timestamp,
        String channelHealth, double warningMin, double criticalMin,
        String normalMsg, String warningMsg, String criticalMsg,
        String normalAction, String warningAction, String criticalAction
    ) {
        SensorThresholdEvaluation eval = new SensorThresholdEvaluation();
        eval.setSensorKey(key);
        eval.setSensorName(name);
        eval.setEnteredValue(value);
        eval.setUnit(unit);
        eval.setTimestamp(timestamp);
        eval.setChannelHealth(channelHealth);
        eval.setWarningThreshold(warningMin);
        eval.setCriticalThreshold(criticalMin);

        if ("offline".equalsIgnoreCase(channelHealth)) {
            eval.setStatus("Offline");
            eval.setAnalysis(name + " is marked OFFLINE and excluded from weighted fusion.");
            eval.setRecommendedAction("Inspect sensor hardware wiring and power supply.");
            return eval;
        }

        if (value >= criticalMin) {
            eval.setStatus("Critical");
            eval.setAnalysis(criticalMsg + " Entered: " + value + " " + unit + ".");
            eval.setRecommendedAction(criticalAction);
        } else if (value >= warningMin) {
            eval.setStatus("Warning");
            eval.setAnalysis(warningMsg + " Entered: " + value + " " + unit + ".");
            eval.setRecommendedAction(warningAction);
        } else {
            eval.setStatus("Normal");
            eval.setAnalysis(normalMsg + " Entered: " + value + " " + unit + ".");
            eval.setRecommendedAction(normalAction);
        }
        return eval;
    }

    private double normalizeToRange(double value, double baseline, double ceiling) {
        if (value <= baseline) return Math.max(0.0, value * 0.002);
        double span = Math.max(1.0, ceiling - baseline);
        return Math.min(1.0, (value - baseline) / span);
    }

    private double statusPenalty(String status) {
        if ("online".equalsIgnoreCase(status)) return 1.0;
        if ("degraded".equalsIgnoreCase(status)) return 0.68;
        return 0.0;
    }

    private int clampInt(int val, int min, int max) {
        return Math.max(min, Math.min(max, val));
    }

    private double clampDouble(double val, double min, double max) {
        return Math.max(min, Math.min(max, val));
    }

    private double round1(double v) { return Math.round(v * 10.0) / 10.0; }
    private double round2(double v) { return Math.round(v * 100.0) / 100.0; }
    private double round3(double v) { return Math.round(v * 1000.0) / 1000.0; }
}
