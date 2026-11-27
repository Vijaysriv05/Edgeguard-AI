package com.edgeguard.repository;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.model.AlertAndSettingsModels.SystemSettings;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.time.Instant;

@Repository
public class SystemSettingsRepository {

    private final MongoConnectionManager mongoManager;

    public SystemSettingsRepository(MongoConnectionManager mongoManager) {
        this.mongoManager = mongoManager;
    }

    public SystemSettings getOrCreateDefault() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            SystemSettings def = new SystemSettings();
            def.setId("default");
            def.setUpdatedAt(Instant.now().toString());
            return def;
        }
        MongoTemplate tpl = mongoManager.getMongoTemplate();
        SystemSettings existing = tpl.findOne(Query.query(Criteria.where("_id").is("default")), SystemSettings.class);
        if (existing != null) {
            if (existing.getSensorThresholds() == null) {
                existing.setSensorThresholds(new com.edgeguard.model.AlertAndSettingsModels.SensorThresholdsConfig());
                tpl.save(existing);
            }
            return existing;
        }
        SystemSettings def = new SystemSettings();
        def.setId("default");
        def.setUpdatedAt(Instant.now().toString());
        tpl.save(def);
        return def;
    }

    public SystemSettings save(SystemSettings settings) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            throw new DatabaseUnavailableException(
                mongoManager.getDiagnosticMessage("Saving sensor threshold settings in MongoDB Atlas")
            );
        }
        return mongoManager.getMongoTemplate().save(settings);
    }
}
