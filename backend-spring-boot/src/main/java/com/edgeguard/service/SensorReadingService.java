package com.edgeguard.service;

import com.edgeguard.dto.RequestDtos.ManualSensorReadingRequest;
import com.edgeguard.model.AlertAndSettingsModels.AlertRecord;
import com.edgeguard.model.AlertAndSettingsModels.SystemSettings;
import com.edgeguard.model.SensorModels.SensorReadingPayload;
import com.edgeguard.websocket.TelemetryWebSocketHandler;
import org.springframework.stereotype.Service;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class SensorReadingService {

    private final DataStoreService dataStore;
    private final TelemetryWebSocketHandler wsHandler;

    public SensorReadingService(DataStoreService dataStore, TelemetryWebSocketHandler wsHandler) {
        this.dataStore = dataStore;
        this.wsHandler = wsHandler;
    }

    public Map<String, Object> submitManualReading(ManualSensorReadingRequest request, String sourceOverride) {
        if (request.getPirIntensity() != null && (request.getPirIntensity().isNaN() || request.getPirIntensity().isInfinite())) {
            throw new IllegalArgumentException("PIR Motion intensity must be a finite number.");
        }
        if (request.getAcousticDb() != null && (request.getAcousticDb().isNaN() || request.getAcousticDb().isInfinite())) {
            throw new IllegalArgumentException("Acoustic level (dB) must be a finite number.");
        }
        if (request.getVibrationIntensity() != null && (request.getVibrationIntensity().isNaN() || request.getVibrationIntensity().isInfinite())) {
            throw new IllegalArgumentException("Piezo Vibration intensity must be a finite number.");
        }

        SystemSettings settings = dataStore.getSettings();
        SensorReadingPayload payload = dataStore.buildManualReadingPayload(request, settings, sourceOverride);
        Map<String, Object> result = dataStore.processAndSaveReading(payload, false);
        wsHandler.broadcast("event:created", result);
        return result;
    }

    public Map<String, Object> getLatestReadingDetails() {
        Map<String, Object> dash = dataStore.getDashboardSummary();
        Object latestReading = dash.get("latestReading");
        Object latestEvent = dash.get("latestEvent");
        boolean hasData = latestReading != null;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("hasData", hasData);
        out.put("latestReading", latestReading);
        out.put("latestEvent", latestEvent);
        if (dash.get("kpis") instanceof Map<?, ?> kpis) {
            out.put("overallStatus", hasData ? kpis.get("overallStatus") : null);
        }
        if (!hasData) {
            out.put("message", "No sensor readings available. Please enter sensor values manually.");
        }
        out.put("dbStatus", dash.get("dbStatus"));
        return out;
    }

    public Map<String, Object> getReadingHistory(int limit, String severity, String search, String dateFrom, String dateTo, int page, int pageSize) {
        Map<String, Object> eventsPage = dataStore.listEvents(search, severity, dateFrom, dateTo, "timestamp", "desc", page, pageSize);
        List<SensorReadingPayload> rawReadings = dataStore.getReadingHistoryDescending(limit);
        boolean hasData = !rawReadings.isEmpty();
        Map<String, Object> out = new LinkedHashMap<>(eventsPage);
        out.put("readings", rawReadings);
        out.put("hasData", hasData);
        if (!hasData) {
            out.put("message", "No sensor readings available. Please enter sensor values manually.");
        }
        out.put("dbStatus", dataStore.getDatabaseStatus());
        return out;
    }

    public Map<String, Object> getSensorDashboard() {
        return dataStore.getDashboardSummary();
    }

    public Map<String, Object> getSensorAlerts(String severity, Boolean resolved) {
        List<AlertRecord> alerts = dataStore.listAlerts(severity, resolved);
        return Map.of(
            "alerts", alerts,
            "simulatedOutputs", dataStore.getSimulatedOutputs(),
            "dbStatus", dataStore.getDatabaseStatus()
        );
    }
}
