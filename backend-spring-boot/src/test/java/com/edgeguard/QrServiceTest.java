package com.edgeguard;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.dto.QrDtos.QrGenerateRequest;
import com.edgeguard.dto.QrDtos.QrScanRequest;
import com.edgeguard.repository.AlertRepository;
import com.edgeguard.repository.SecurityEventRepository;
import com.edgeguard.repository.SensorReadingRepository;
import com.edgeguard.repository.SystemSettingsRepository;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import com.edgeguard.service.DataStoreService;
import com.edgeguard.service.MultimodalFusionService;
import com.edgeguard.service.QrService;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class QrServiceTest {

    @Test
    void extractsTokensFromUrlJsonAndPlainText() {
        assertEquals(
            "EGQR-1234ABCD5678",
            QrService.extractToken("https://edgeguard.local/?qrToken=EGQR-1234ABCD5678")
        );
        assertEquals(
            "EGQR-9988FFEEDDCC",
            QrService.extractToken("{\"qrToken\":\"EGQR-9988FFEEDDCC\",\"node\":\"EDGE-NODE-01\"}")
        );
        assertEquals(
            "EGQR-ABCD11223344",
            QrService.extractToken("  EGQR-ABCD11223344  ")
        );
    }

    @Test
    void qrServiceRefusesWhenMongoUnavailable() {
        MongoConnectionManager disconnectedManager = new MongoConnectionManager();
        DataStoreService dataStore = new DataStoreService(
            disconnectedManager,
            new SensorReadingRepository(disconnectedManager),
            new SecurityEventRepository(disconnectedManager),
            new AlertRepository(disconnectedManager),
            new SystemSettingsRepository(disconnectedManager),
            new MultimodalFusionService()
        );
        QrService qrService = new QrService(disconnectedManager, dataStore);

        assertThrows(DatabaseUnavailableException.class, () -> qrService.generateSession(new QrGenerateRequest()));

        QrScanRequest scanReq = new QrScanRequest();
        scanReq.setRawPayload("EGQR-1234ABCD5678");
        assertThrows(DatabaseUnavailableException.class, () -> qrService.scanAndVerify(scanReq));
    }
}
