package com.edgeguard.config;

import com.edgeguard.model.AlertAndSettingsModels.DatabaseStatusInfo;
import com.mongodb.client.MongoClient;
import com.mongodb.client.MongoClients;
import org.bson.Document;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.stereotype.Component;

import jakarta.annotation.PostConstruct;
import jakarta.annotation.PreDestroy;

@Component
public class MongoConnectionManager {

    @Value("${edgeguard.mongodb.uri:}")
    private String configuredUri;

    @Value("${edgeguard.mongodb.database:edgeguard}")
    private String databaseName;

    private volatile MongoClient mongoClient;
    private volatile MongoTemplate mongoTemplate;
    private volatile String storageMode = "disconnected";
    private volatile String status = "disconnected";
    private volatile String errorMessage = null;

    @PostConstruct
    public void init() {
        connect();
    }

    public synchronized DatabaseStatusInfo connect() {
        String uri = stripQuotes(configuredUri);
        String dbName = stripQuotes(databaseName);
        if (dbName.isEmpty()) dbName = "edgeguard";
        this.databaseName = dbName;

        if (uri.isEmpty()) {
            closeClient();
            this.storageMode = "disconnected";
            this.status = "disconnected";
            this.errorMessage = "MONGODB_URI is not configured. Configure MONGODB_URI to persist sensor readings and analysis records in MongoDB Atlas.";
            return getStatus(new DatabaseStatusInfo.CollectionCounts(0, 0, 0, 0));
        }

        try {
            closeClient();
            MongoClient client = MongoClients.create(uri);
            MongoTemplate template = new MongoTemplate(client, dbName);
            template.executeCommand(new Document("ping", 1));

            this.mongoClient = client;
            this.mongoTemplate = template;
            this.storageMode = "mongodb";
            this.status = "connected";
            this.errorMessage = null;
        } catch (Exception ex) {
            closeClient();
            this.storageMode = "disconnected";
            this.status = "error";
            this.errorMessage = "MongoDB Atlas connection failed (" + ex.getMessage() + ").";
        }
        return getStatus(new DatabaseStatusInfo.CollectionCounts(0, 0, 0, 0));
    }

    public boolean isMongoConnected() {
        return "mongodb".equals(storageMode) && mongoTemplate != null;
    }

    public boolean isUriConfigured() {
        return !stripQuotes(configuredUri).isEmpty();
    }

    public String getDiagnosticMessage(String featureContext) {
        if (!isUriConfigured()) {
            return "MONGODB_URI is not configured in Spring Boot. Create a .env file in backend-spring-boot/ (or project root) with MONGODB_URI=your_mongodb_atlas_uri and JWT_SECRET=your_secret, then restart mvn spring-boot:run.";
        }
        if (errorMessage != null && !errorMessage.isBlank()) {
            return errorMessage + " Check your MongoDB Atlas username/password and Network Access IP whitelist (0.0.0.0/0).";
        }
        return "MongoDB Atlas is not connected. " + featureContext + " requires MONGODB_URI to be configured and reachable.";
    }

    public MongoTemplate getMongoTemplate() {
        return mongoTemplate;
    }

    public String getDatabaseName() {
        return databaseName;
    }

    public DatabaseStatusInfo getStatus(DatabaseStatusInfo.CollectionCounts fallbackCounts) {
        DatabaseStatusInfo info = new DatabaseStatusInfo();
        boolean connected = isMongoConnected();
        info.setStorageMode(connected ? "mongodb" : "disconnected");
        info.setStatus(connected ? "connected" : this.status);
        info.setDatabaseName(this.databaseName);
        info.setUriConfigured(isUriConfigured());
        info.setErrorMessage(this.errorMessage);

        if (connected) {
            info.setHostLabel("MongoDB Atlas Cluster (" + databaseName + ")");
            try {
                long sr = mongoTemplate.getCollection("sensor_readings").countDocuments();
                long se = mongoTemplate.getCollection("security_events").countDocuments();
                long al = mongoTemplate.getCollection("alerts").countDocuments();
                long ss = mongoTemplate.getCollection("system_settings").countDocuments();
                long fp = mongoTemplate.getCollection("face_profiles").countDocuments();
                long aa = mongoTemplate.getCollection("access_attempts").countDocuments();
                long rep = mongoTemplate.getCollection("security_reports").countDocuments();
                info.setCollections(new DatabaseStatusInfo.CollectionCounts(sr, se, al, ss, fp, aa, rep));
            } catch (Exception ex) {
                info.setErrorMessage(ex.getMessage());
                info.setCollections(fallbackCounts);
            }
        } else {
            info.setHostLabel("MongoDB Atlas Not Connected");
            info.setCollections(fallbackCounts);
        }
        return info;
    }

    @PreDestroy
    public void closeClient() {
        if (mongoClient != null) {
            try {
                mongoClient.close();
            } catch (Exception ignored) {}
            mongoClient = null;
            mongoTemplate = null;
        }
    }

    private String stripQuotes(String raw) {
        if (raw == null) return "";
        String s = raw.trim();
        if ((s.startsWith("\"") && s.endsWith("\"")) || (s.startsWith("'") && s.endsWith("'"))) {
            if (s.length() >= 2) {
                s = s.substring(1, s.length() - 1).trim();
            }
        }
        return s;
    }
}
