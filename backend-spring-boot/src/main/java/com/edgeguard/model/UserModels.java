package com.edgeguard.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import org.springframework.data.annotation.Id;
import org.springframework.data.mongodb.core.index.Indexed;
import org.springframework.data.mongodb.core.mapping.Document;

public class UserModels {

    @Document(collection = "users")
    public static class UserRecord {
        @Id
        private String id;
        private String fullName;

        @Indexed(unique = true)
        private String email;

        @JsonIgnore
        private String passwordHash;

        private String role = "OPERATOR";
        private String createdAt;
        private String lastLoginAt;

        public UserRecord() {}

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getPasswordHash() { return passwordHash; }
        public void setPasswordHash(String passwordHash) { this.passwordHash = passwordHash; }
        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
        public String getCreatedAt() { return createdAt; }
        public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
        public String getLastLoginAt() { return lastLoginAt; }
        public void setLastLoginAt(String lastLoginAt) { this.lastLoginAt = lastLoginAt; }

        public UserPublicDto toPublicDto() {
            return new UserPublicDto(id, fullName, email, role, createdAt, lastLoginAt);
        }
    }

    public static class UserPublicDto {
        private String id;
        private String fullName;
        private String email;
        private String role;
        private String createdAt;
        private String lastLoginAt;

        public UserPublicDto() {}

        public UserPublicDto(String id, String fullName, String email, String role, String createdAt, String lastLoginAt) {
            this.id = id;
            this.fullName = fullName;
            this.email = email;
            this.role = role;
            this.createdAt = createdAt;
            this.lastLoginAt = lastLoginAt;
        }

        public String getId() { return id; }
        public void setId(String id) { this.id = id; }
        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getRole() { return role; }
        public void setRole(String role) { this.role = role; }
        public String getCreatedAt() { return createdAt; }
        public void setCreatedAt(String createdAt) { this.createdAt = createdAt; }
        public String getLastLoginAt() { return lastLoginAt; }
        public void setLastLoginAt(String lastLoginAt) { this.lastLoginAt = lastLoginAt; }
    }
}
