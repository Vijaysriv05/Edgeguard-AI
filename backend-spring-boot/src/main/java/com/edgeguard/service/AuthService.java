package com.edgeguard.service;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.dto.AuthDtos.AuthResponse;
import com.edgeguard.dto.AuthDtos.LoginRequest;
import com.edgeguard.dto.AuthDtos.RegisterRequest;
import com.edgeguard.model.UserModels.UserPublicDto;
import com.edgeguard.model.UserModels.UserRecord;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.data.mongodb.core.query.Criteria;
import org.springframework.data.mongodb.core.query.Query;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.Locale;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
public class AuthService {

    private static final Pattern UPPER_PATTERN = Pattern.compile("[A-Z]");
    private static final Pattern LOWER_PATTERN = Pattern.compile("[a-z]");
    private static final Pattern DIGIT_PATTERN = Pattern.compile("[0-9]");

    private final MongoConnectionManager mongoManager;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
        MongoConnectionManager mongoManager,
        PasswordEncoder passwordEncoder,
        JwtService jwtService
    ) {
        this.mongoManager = mongoManager;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    public AuthResponse register(RegisterRequest req) {
        ensureMongoConnected();

        String fullName = req.getFullName() == null ? "" : req.getFullName().trim();
        String email = normalizeEmail(req.getEmail());
        String password = req.getPassword() == null ? "" : req.getPassword();
        String confirmPassword = req.getConfirmPassword() == null ? "" : req.getConfirmPassword();

        if (fullName.length() < 2) {
            throw new AuthValidationException("Full name must be at least 2 characters.");
        }
        if (!password.equals(confirmPassword)) {
            throw new AuthValidationException("Password and confirm password do not match.");
        }
        if (!isStrongPassword(password)) {
            throw new AuthValidationException(
                "Password must be at least 8 characters and include uppercase, lowercase, and a number."
            );
        }

        MongoTemplate template = mongoManager.getMongoTemplate();
        UserRecord existing = template.findOne(
            Query.query(Criteria.where("email").is(email)),
            UserRecord.class
        );
        if (existing != null) {
            throw new EmailConflictException("An account with this email address already exists.");
        }

        String now = Instant.now().toString();
        UserRecord user = new UserRecord();
        user.setId(UUID.randomUUID().toString());
        user.setFullName(fullName);
        user.setEmail(email);
        user.setPasswordHash(passwordEncoder.encode(password));
        user.setRole(resolveSingleAdminRole(email));
        user.setCreatedAt(now);
        user.setLastLoginAt(now);

        template.save(user);

        long ttl = jwtService.getExpirationMs(false);
        String token = jwtService.generateToken(user, false);
        return new AuthResponse(token, ttl, user.toPublicDto(), "Account registered successfully.");
    }

    public AuthResponse login(LoginRequest req) {
        ensureMongoConnected();

        String email = normalizeEmail(req.getEmail());
        String password = req.getPassword() == null ? "" : req.getPassword();

        MongoTemplate template = mongoManager.getMongoTemplate();
        UserRecord user = template.findOne(
            Query.query(Criteria.where("email").is(email)),
            UserRecord.class
        );

        if (user == null || user.getPasswordHash() == null || !passwordEncoder.matches(password, user.getPasswordHash())) {
            throw new InvalidCredentialsException("Invalid email address or password.");
        }

        user.setRole(resolveSingleAdminRole(user.getEmail()));
        user.setLastLoginAt(Instant.now().toString());
        template.save(user);

        long ttl = jwtService.getExpirationMs(req.isRememberMe());
        String token = jwtService.generateToken(user, req.isRememberMe());
        return new AuthResponse(token, ttl, user.toPublicDto(), "Login successful.");
    }

    public UserPublicDto getCurrentUser(String userId) {
        ensureMongoConnected();
        if (userId == null || userId.isBlank()) {
            throw new InvalidCredentialsException("Authentication token is invalid.");
        }
        MongoTemplate template = mongoManager.getMongoTemplate();
        UserRecord user = template.findById(userId, UserRecord.class);
        if (user == null) {
            throw new InvalidCredentialsException("User account no longer exists.");
        }
        String enforcedRole = resolveSingleAdminRole(user.getEmail());
        if (!enforcedRole.equals(user.getRole())) {
            user.setRole(enforcedRole);
            template.save(user);
        }
        return user.toPublicDto();
    }

    private static String resolveSingleAdminRole(String email) {
        return "vijaysrivenkat2105@gmail.com".equals(normalizeEmail(email)) ? "ADMIN" : "OPERATOR";
    }

    private void ensureMongoConnected() {
        if (!mongoManager.isMongoConnected() || mongoManager.getMongoTemplate() == null) {
            throw new DatabaseUnavailableException(
                mongoManager.getDiagnosticMessage("Real user registration and authentication")
            );
        }
    }

    private static String normalizeEmail(String raw) {
        return raw == null ? "" : raw.trim().toLowerCase(Locale.ROOT);
    }

    private static boolean isStrongPassword(String password) {
        return password.length() >= 8
            && UPPER_PATTERN.matcher(password).find()
            && LOWER_PATTERN.matcher(password).find()
            && DIGIT_PATTERN.matcher(password).find();
    }

    public static class DatabaseUnavailableException extends RuntimeException {
        public DatabaseUnavailableException(String message) { super(message); }
    }

    public static class EmailConflictException extends RuntimeException {
        public EmailConflictException(String message) { super(message); }
    }

    public static class InvalidCredentialsException extends RuntimeException {
        public InvalidCredentialsException(String message) { super(message); }
    }

    public static class AuthValidationException extends RuntimeException {
        public AuthValidationException(String message) { super(message); }
    }
}
