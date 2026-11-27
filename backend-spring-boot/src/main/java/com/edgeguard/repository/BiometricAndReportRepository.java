package com.edgeguard.repository;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.model.BiometricAndReportModels.*;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import org.springframework.data.domain.Sort;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public class BiometricAndReportRepository {

    private final MongoConnectionManager mongoManager;

    public BiometricAndReportRepository(MongoConnectionManager mongoManager) {
        this.mongoManager = mongoManager;
    }

    private MongoTemplate requireMongo() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            throw new DatabaseUnavailableException(
                mongoManager.getDiagnosticMessage("Persisting biometric profiles, access logs, and security reports in MongoDB Atlas")
            );
        }
        return mongoManager.getMongoTemplate();
    }

    public FaceProfileRecord saveFaceProfile(FaceProfileRecord profile) {
        return requireMongo().save(profile);
    }

    public List<FaceProfileRecord> findAllFaceProfilesDesc() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        return mongoManager.getMongoTemplate().find(
            new Query().with(Sort.by(Sort.Direction.DESC, "enrolledAt")),
            FaceProfileRecord.class
        );
    }

    public FaceProfileRecord findFaceProfileById(String id) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return null;
        }
        return mongoManager.getMongoTemplate().findOne(
            Query.query(Criteria.where("_id").is(id)),
            FaceProfileRecord.class
        );
    }

    public boolean deleteFaceProfileById(String id) {
        var res = requireMongo().remove(Query.query(Criteria.where("_id").is(id)), FaceProfileRecord.class);
        return res.getDeletedCount() > 0;
    }

    public AccessAttemptRecord saveAccessAttempt(AccessAttemptRecord attempt) {
        return requireMongo().save(attempt);
    }

    public List<AccessAttemptRecord> findAllAccessAttemptsDesc() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        return mongoManager.getMongoTemplate().find(
            new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")),
            AccessAttemptRecord.class
        );
    }

    public LivenessCheckRecord saveLivenessCheck(LivenessCheckRecord check) {
        return requireMongo().save(check);
    }

    public List<LivenessCheckRecord> findAllLivenessChecksDesc() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        return mongoManager.getMongoTemplate().find(
            new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")),
            LivenessCheckRecord.class
        );
    }

    public SecurityReportRecord saveReport(SecurityReportRecord report) {
        return requireMongo().save(report);
    }

    public List<SecurityReportRecord> findAllReportsDesc() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            return List.of();
        }
        return mongoManager.getMongoTemplate().find(
            new Query().with(Sort.by(Sort.Direction.DESC, "timestamp")),
            SecurityReportRecord.class
        );
    }

    public SecurityReportRecord findReportByIdOrCode(String key) {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null || key == null) {
            return null;
        }
        return mongoManager.getMongoTemplate().findOne(
            Query.query(new Criteria().orOperator(Criteria.where("_id").is(key), Criteria.where("reportCode").is(key))),
            SecurityReportRecord.class
        );
    }
}
