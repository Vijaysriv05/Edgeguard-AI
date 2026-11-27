package com.edgeguard.controller;

import com.edgeguard.dto.RequestDtos.ManualSensorReadingRequest;
import com.edgeguard.model.AlertAndSettingsModels.SystemSettings;
import com.edgeguard.model.SensorModels.SensorReadingPayload;
import com.edgeguard.service.DataStoreService;
import com.edgeguard.service.SensorReadingService;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/sensors")
public class SensorReadingController {

    private final SensorReadingService sensorReadingService;
    private final DataStoreService dataStore;

    public SensorReadingController(SensorReadingService sensorReadingService, DataStoreService dataStore) {
        this.sensorReadingService = sensorReadingService;
        this.dataStore = dataStore;
    }

    /**
     * Submit manual sensor readings, validate against physical bounds, analyze via thresholds + fusion,
     * persist in MongoDB Atlas (edgeguard), and return full analysis response.
     */
    @PostMapping("/readings")
    public ResponseEntity<Map<String, Object>> submitReading(
        @Valid @RequestBody ManualSensorReadingRequest request,
        @RequestHeader(value = "x-edgeguard-source", required = false) String sourceHeader
    ) {
        String sourceOverride = "esp32".equalsIgnoreCase(sourceHeader) ? "esp32_hardware" : "MANUAL";
        Map<String, Object> result = sensorReadingService.submitManualReading(request, sourceOverride);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @PostMapping("/ingest")
    public ResponseEntity<Map<String, Object>> ingestReading(
        @Valid @RequestBody ManualSensorReadingRequest request,
        @RequestHeader(value = "x-edgeguard-source", required = false) String sourceHeader
    ) {
        String sourceOverride = "esp32".equalsIgnoreCase(sourceHeader) ? "esp32_hardware" : "MANUAL";
        Map<String, Object> result = sensorReadingService.submitManualReading(request, sourceOverride);
        return ResponseEntity.status(HttpStatus.CREATED).body(result);
    }

    @GetMapping("/readings/latest")
    public Map<String, Object> getLatestReading() {
        return sensorReadingService.getLatestReadingDetails();
    }

    @GetMapping("/readings/history")
    public Map<String, Object> getReadingHistory(
        @RequestParam(defaultValue = "50") int limit,
        @RequestParam(required = false) String severity,
        @RequestParam(required = false) String search,
        @RequestParam(required = false) String dateFrom,
        @RequestParam(required = false) String dateTo,
        @RequestParam(defaultValue = "1") int page,
        @RequestParam(defaultValue = "20") int pageSize
    ) {
        return sensorReadingService.getReadingHistory(limit, severity, search, dateFrom, dateTo, page, pageSize);
    }

    @GetMapping("/dashboard")
    public Map<String, Object> getSensorDashboard() {
        return sensorReadingService.getSensorDashboard();
    }

    @GetMapping("/alerts")
    public Map<String, Object> getSensorAlerts(
        @RequestParam(required = false) String severity,
        @RequestParam(required = false) Boolean resolved
    ) {
        return sensorReadingService.getSensorAlerts(severity, resolved);
    }

    @GetMapping("/live")
    public Map<String, Object> liveSensors(@RequestParam(defaultValue = "30") int limit) {
        int clamped = Math.min(100, Math.max(1, limit));
        List<SensorReadingPayload> history = dataStore.getRecentReadings(clamped);
        SystemSettings settings = dataStore.getSettings();
        SensorReadingPayload latest = history.isEmpty() ? null : history.get(history.size() - 1);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("inputMode", "MANUAL");
        res.put("hasData", !history.isEmpty());
        res.put("latest", latest);
        res.put("history", history);
        res.put("reliability", settings.getSensorReliability());
        res.put("sensorThresholds", settings.getSensorThresholds());
        res.put("thresholds", settings.getSensorThresholds());
        res.put("dbStatus", dataStore.getDatabaseStatus());
        return res;
    }
}
