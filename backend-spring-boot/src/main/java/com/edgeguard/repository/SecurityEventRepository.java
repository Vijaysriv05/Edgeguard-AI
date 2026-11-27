package com.edgeguard.repository;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.model.SecurityEventModels.SecurityEventRecord;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class SecurityEventRepository {

    private final MongoConnectionManager mongoManager;

    public SecurityEventRepository(MongoConnectionManager mongoManager) {
        this.mongoManager = mongoManager;
    }

    private MongoTemplate requireMongo() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            throw new DatabaseUnavailableException(
                mongoManager.getDiagnosticMessage("Storing and querying security analysis events in MongoDB Atlas")
            );
        }
        return mongoManager.getMongoTemplate();
    }

    public SecurityEventRecord save(SecurityEventRecord event) {
        return requireMongo().save(event);
    }

    public SecurityEventRecord findById(String id) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return null;
        }
        return mongoManager.getMongoTemplate().findOne(
            Query.query(Criteria.where("_id").is(id)),
            SecurityEventRecord.class
        );
    }

    public SecurityEventRecord findBySubmissionId(String submissionId) {
        if (submissionId == null || submissionId.isBlank() || !mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return null;
        }
        return mongoManager.getMongoTemplate().findOne(
            Query.query(Criteria.where("submissionId").is(submissionId)),
            SecurityEventRecord.class
        );
    }

    public List<SecurityEventRecord> findAllDescending() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        return mongoManager.getMongoTemplate().find(
            new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")),
            SecurityEventRecord.class
        );
    }

    public long countAll() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return 0L;
        }
        return mongoManager.getMongoTemplate().count(new Query(), SecurityEventRecord.class);
    }

    public void updateAiBriefing(String eventId, String briefing) {
        requireMongo().updateFirst(
            Query.query(Criteria.where("_id").is(eventId)),
            Update.update("aiBriefing", briefing),
            SecurityEventRecord.class
        );
    }

    public void updateStatus(String eventId, String status) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) return;
        mongoManager.getMongoTemplate().updateFirst(
            Query.query(Criteria.where("_id").is(eventId)),
            Update.update("status", status),
            SecurityEventRecord.class
        );
    }
}
