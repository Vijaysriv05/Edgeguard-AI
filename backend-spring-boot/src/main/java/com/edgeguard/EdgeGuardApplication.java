package com.edgeguard;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.data.mongo.MongoDataAutoConfiguration;
import org.springframework.boot.autoconfigure.data.mongo.MongoRepositoriesAutoConfiguration;
import org.springframework.boot.autoconfigure.mongo.MongoAutoConfiguration;

/**
 * Main entry point for EdgeGuard AI Spring Boot Backend.
 * Mongo auto-configuration is excluded so MongoConnectionManager connects dynamically
 * using MONGODB_URI (database: edgeguard) without requiring localhost:27017 defaults.
 */
@SpringBootApplication(exclude = {
    MongoAutoConfiguration.class,
    MongoDataAutoConfiguration.class,
    MongoRepositoriesAutoConfiguration.class
})
public class EdgeGuardApplication {
    public static void main(String[] args) {
        SpringApplication.run(EdgeGuardApplication.class, args);
    }
}
