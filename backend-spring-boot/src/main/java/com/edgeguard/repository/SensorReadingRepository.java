package com.edgeguard.repository;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.model.SensorModels.SensorReadingPayload;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.util.Collections;
import java.util.List;

@Repository
public class SensorReadingRepository {

    private final MongoConnectionManager mongoManager;

    public SensorReadingRepository(MongoConnectionManager mongoManager) {
        this.mongoManager = mongoManager;
    }

    private MongoTemplate requireMongo() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            throw new DatabaseUnavailableException(
                mongoManager.getDiagnosticMessage("Storing and querying sensor readings in MongoDB Atlas")
            );
        }
        return mongoManager.getMongoTemplate();
    }

    public SensorReadingPayload save(SensorReadingPayload reading) {
        return requireMongo().save(reading);
    }

    public SensorReadingPayload findBySubmissionId(String submissionId) {
        if (submissionId == null || submissionId.isBlank()) return null;
        return requireMongo().findOne(
            Query.query(Criteria.where("submissionId").is(submissionId)),
            SensorReadingPayload.class
        );
    }

    public SensorReadingPayload findLatest() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return null;
        }
        Query q = new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")).limit(1);
        return mongoManager.getMongoTemplate().findOne(q, SensorReadingPayload.class);
    }

    public List<SensorReadingPayload> findRecentAscending(int limit) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        int clamped = Math.max(1, Math.min(500, limit));
        Query q = new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")).limit(clamped);
        List<SensorReadingPayload> list = mongoManager.getMongoTemplate().find(q, SensorReadingPayload.class);
        Collections.reverse(list);
        return list;
    }

    public List<SensorReadingPayload> findHistoryDescending(int limit) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        int clamped = Math.max(1, Math.min(500, limit));
        Query q = new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")).limit(clamped);
        return mongoManager.getMongoTemplate().find(q, SensorReadingPayload.class);
    }

    public long countAll() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return 0L;
        }
        return mongoManager.getMongoTemplate().count(new Query(), SensorReadingPayload.class);
    }
}
