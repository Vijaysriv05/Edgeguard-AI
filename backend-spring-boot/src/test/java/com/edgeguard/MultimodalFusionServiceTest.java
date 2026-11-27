package com.edgeguard;

import com.edgeguard.model.AlertAndSettingsModels.SystemSettings;
import com.edgeguard.model.SecurityEventModels.FusionAnalysisResult;
import com.edgeguard.model.SensorModels.*;
import com.edgeguard.service.MultimodalFusionService;
import org.junit.jupiter.api.Test;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;

class MultimodalFusionServiceTest {

    private final MultimodalFusionService fusionService = new MultimodalFusionService();

    private SensorReadingPayload makeManualReading(
        int pir, String pirStatus,
        double acoustic, String acStatus,
        int vibration, String vibStatus,
        SystemSettings settings
    ) {
        SensorReadingPayload reading = new SensorReadingPayload();
        reading.setId("sr-" + UUID.randomUUID());
        reading.setDeviceId("EDGE-NODE-01");
        reading.setSource("MANUAL");
        reading.setScenarioId("manual");
        reading.setTimestamp(Instant.now().toString());
        reading.setPir(new PirSensorData(pir >= 30, pir, pirStatus, settings.getSensorReliability().getPir(), "Perimeter Entry Zone A"));
        reading.setAcoustic(new AcousticSensorData(acoustic, acoustic >= 55.0, acoustic >= 80 ? "Impulsive" : "Ambient", acStatus, settings.getSensorReliability().getAcoustic()));
        reading.setVibration(new VibrationSensorData(vibration, vibration >= 30, "Main Door Frame", vibStatus, settings.getSensorReliability().getVibration()));
        return reading;
    }

    @Test
    void evaluatesNormalWarningCriticalAndOfflineFaultResilience() {
        SystemSettings settings = new SystemSettings();

        // 1. Normal manual reading -> Normal / Safe
        SensorReadingPayload normal = makeManualReading(5, "online", 36.0, "online", 2, "online", settings);
        FusionAnalysisResult normalRes = fusionService.analyze(normal, List.of(), settings);
        assertEquals("Normal", normalRes.getOverallStatus());
        assertEquals("Safe", normalRes.getClassification());
        assertEquals(3, normalRes.getSensorEvaluations().size());

        // 2. Single-sensor spike -> False-alarm damped -> Warning / Low Risk
        SensorReadingPayload dist = makeManualReading(4, "online", 85.0, "online", 6, "online", settings);
        FusionAnalysisResult distRes = fusionService.analyze(dist, List.of(normal), settings);
        assertTrue(distRes.isFalseAlarmDamped());
        assertEquals("Warning", distRes.getOverallStatus());

        // 3. Multi-sensor elevated -> Warning / Suspicious
        SensorReadingPayload warn1 = makeManualReading(62, "online", 68.0, "online", 55, "online", settings);
        SensorReadingPayload warn2 = makeManualReading(66, "online", 70.0, "online", 58, "online", settings);
        FusionAnalysisResult warnRes = fusionService.analyze(warn2, List.of(warn1), settings);
        assertEquals("Warning", warnRes.getOverallStatus());

        // 4. Multi-sensor high readings -> Critical
        SensorReadingPayload crit1 = makeManualReading(90, "online", 92.0, "online", 88, "online", settings);
        SensorReadingPayload crit2 = makeManualReading(92, "online", 94.0, "online", 90, "online", settings);
        FusionAnalysisResult critRes = fusionService.analyze(crit2, List.of(crit1), settings);
        assertEquals("Critical", critRes.getOverallStatus());
        assertEquals("Critical", critRes.getClassification());
        assertTrue(critRes.getThreatScore() >= 75);

        // 5. Offline Vibration Sensor Fault Resilience
        SensorReadingPayload faultReading = makeManualReading(90, "online", 92.0, "online", 0, "offline", settings);
        FusionAnalysisResult faultRes = fusionService.analyze(faultReading, List.of(crit1), settings);
        assertEquals(2, faultRes.getHealthySensorCount());
        assertTrue(faultRes.getThreatScore() >= 65);
    }
}
