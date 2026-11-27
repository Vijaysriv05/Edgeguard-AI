package com.edgeguard.service;

import com.edgeguard.model.UserModels.UserRecord;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import jakarta.annotation.PostConstruct;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Date;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    @Value("${edgeguard.jwt.secret:}")
    private String configuredSecret;

    @Value("${edgeguard.jwt.expiration-ms:86400000}")
    private long defaultExpirationMs;

    @Value("${edgeguard.jwt.remember-expiration-ms:604800000}")
    private long rememberExpirationMs;

    private SecretKey signingKey;

    @PostConstruct
    public void init() {
        String trimmed = configuredSecret == null ? "" : configuredSecret.trim();
        if (trimmed.isEmpty()) {
            this.signingKey = Jwts.SIG.HS256.key().build();
            log.warn("JWT_SECRET environment variable is not set; generated an ephemeral HS256 signing key for this session.");
            return;
        }
        try {
            byte[] rawBytes = trimmed.getBytes(StandardCharsets.UTF_8);
            if (rawBytes.length < 32) {
                MessageDigest digest = MessageDigest.getInstance("SHA-256");
                rawBytes = digest.digest(rawBytes);
            }
            this.signingKey = Keys.hmacShaKeyFor(rawBytes);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to initialize JWT signing key", ex);
        }
    }

    public long getExpirationMs(boolean rememberMe) {
        return rememberMe ? rememberExpirationMs : defaultExpirationMs;
    }

    public String generateToken(UserRecord user, boolean rememberMe) {
        Instant now = Instant.now();
        long ttlMs = getExpirationMs(rememberMe);
        Instant expiresAt = now.plusMillis(ttlMs);

        return Jwts.builder()
            .subject(user.getId())
            .claim("email", user.getEmail())
            .claim("fullName", user.getFullName())
            .claim("role", user.getRole() == null ? "OPERATOR" : user.getRole())
            .issuedAt(Date.from(now))
            .expiration(Date.from(expiresAt))
            .signWith(signingKey)
            .compact();
    }

    public Claims parseAndValidate(String token) {
        return Jwts.parser()
            .verifyWith(signingKey)
            .build()
            .parseSignedClaims(token)
            .getPayload();
    }
}
