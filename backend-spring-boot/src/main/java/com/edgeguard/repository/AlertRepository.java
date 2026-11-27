package com.edgeguard.repository;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.model.AlertAndSettingsModels.AlertRecord;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class AlertRepository {

    private final MongoConnectionManager mongoManager;

    public AlertRepository(MongoConnectionManager mongoManager) {
        this.mongoManager = mongoManager;
    }

    private MongoTemplate requireMongo() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            throw new DatabaseUnavailableException(
                mongoManager.getDiagnosticMessage("Managing sensor alerts in MongoDB Atlas")
            );
        }
        return mongoManager.getMongoTemplate();
    }

    public AlertRecord save(AlertRecord alert) {
        return requireMongo().save(alert);
    }

    public AlertRecord findById(String id) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return null;
        }
        return mongoManager.getMongoTemplate().findOne(
            Query.query(Criteria.where("_id").is(id)),
            AlertRecord.class
        );
    }

    public AlertRecord findByEventId(String eventId) {
        if (eventId == null || !mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return null;
        }
        return mongoManager.getMongoTemplate().findOne(
            Query.query(Criteria.where("eventId").is(eventId)),
            AlertRecord.class
        );
    }

    public List<AlertRecord> findAllDescending() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        return mongoManager.getMongoTemplate().find(
            new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")),
            AlertRecord.class
        );
    }
}
