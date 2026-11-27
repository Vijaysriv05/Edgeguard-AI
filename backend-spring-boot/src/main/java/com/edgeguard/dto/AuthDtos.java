package com.edgeguard.dto;

import com.edgeguard.model.UserModels.UserPublicDto;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public class AuthDtos {

    public static class RegisterRequest {
        @NotBlank(message = "Full name is required.")
        @Size(min = 2, max = 80, message = "Full name must be between 2 and 80 characters.")
        private String fullName;

        @NotBlank(message = "Email address is required.")
        @Email(message = "Please provide a valid email address.")
        private String email;

        @NotBlank(message = "Password is required.")
        @Size(min = 8, max = 128, message = "Password must be at least 8 characters long.")
        private String password;

        @NotBlank(message = "Please confirm your password.")
        private String confirmPassword;

        public String getFullName() { return fullName; }
        public void setFullName(String fullName) { this.fullName = fullName; }
        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
        public String getConfirmPassword() { return confirmPassword; }
        public void setConfirmPassword(String confirmPassword) { this.confirmPassword = confirmPassword; }
    }

    public static class LoginRequest {
        @NotBlank(message = "Email address is required.")
        @Email(message = "Please provide a valid email address.")
        private String email;

        @NotBlank(message = "Password is required.")
        private String password;

        private boolean rememberMe = false;

        public String getEmail() { return email; }
        public void setEmail(String email) { this.email = email; }
        public String getPassword() { return password; }
        public void setPassword(String password) { this.password = password; }
        public boolean isRememberMe() { return rememberMe; }
        public void setRememberMe(boolean rememberMe) { this.rememberMe = rememberMe; }
    }

    public static class AuthResponse {
        private String token;
        private long expiresInMs;
        private UserPublicDto user;
        private String message;

        public AuthResponse() {}

        public AuthResponse(String token, long expiresInMs, UserPublicDto user, String message) {
            this.token = token;
            this.expiresInMs = expiresInMs;
            this.user = user;
            this.message = message;
        }

        public String getToken() { return token; }
        public void setToken(String token) { this.token = token; }
        public long getExpiresInMs() { return expiresInMs; }
        public void setExpiresInMs(long expiresInMs) { this.expiresInMs = expiresInMs; }
        public UserPublicDto getUser() { return user; }
        public void setUser(UserPublicDto user) { this.user = user; }
        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }
    }
}
