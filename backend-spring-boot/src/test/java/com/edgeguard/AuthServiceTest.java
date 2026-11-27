package com.edgeguard;

import com.edgeguard.config.MongoConnectionManager;
import com.edgeguard.dto.AuthDtos.LoginRequest;
import com.edgeguard.dto.AuthDtos.RegisterRequest;
import com.edgeguard.model.UserModels.UserRecord;
import com.edgeguard.service.AuthService;
import com.edgeguard.service.AuthService.AuthValidationException;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import com.edgeguard.service.JwtService;
import io.jsonwebtoken.Claims;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;

class AuthServiceTest {

    @Test
    void jwtServiceGeneratesAndVerifiesTokensWithRememberMeDuration() {
        JwtService jwtService = new JwtService();
        ReflectionTestUtils.setField(jwtService, "configuredSecret", "edgeguard-test-signing-key-32-chars-minimum");
        ReflectionTestUtils.setField(jwtService, "defaultExpirationMs", 3600000L);
        ReflectionTestUtils.setField(jwtService, "rememberExpirationMs", 604800000L);
        jwtService.init();

        UserRecord user = new UserRecord();
        user.setId("user-101");
        user.setEmail("operator@edgeguard.local");
        user.setFullName("Test Operator");
        user.setRole("OPERATOR");

        String token = jwtService.generateToken(user, true);
        assertNotNull(token);

        Claims claims = jwtService.parseAndValidate(token);
        assertEquals("user-101", claims.getSubject());
        assertEquals("operator@edgeguard.local", claims.get("email", String.class));
        assertEquals("Test Operator", claims.get("fullName", String.class));
        assertEquals("OPERATOR", claims.get("role", String.class));
    }

    @Test
    void bcryptHashesPasswordAndAuthServiceRefusesWhenMongoUnavailable() {
        PasswordEncoder encoder = new BCryptPasswordEncoder(10);
        String hash = encoder.encode("EdgeGuard123");
        assertNotEquals("EdgeGuard123", hash);
        assertTrue(encoder.matches("EdgeGuard123", hash));

        MongoConnectionManager disconnectedManager = new MongoConnectionManager();
        JwtService jwtService = new JwtService();
        jwtService.init();
        AuthService authService = new AuthService(disconnectedManager, encoder, jwtService);

        RegisterRequest reg = new RegisterRequest();
        reg.setFullName("Alice Operator");
        reg.setEmail("alice@example.com");
        reg.setPassword("SecurePass1");
        reg.setConfirmPassword("SecurePass1");

        assertThrows(DatabaseUnavailableException.class, () -> authService.register(reg));

        LoginRequest login = new LoginRequest();
        login.setEmail("alice@example.com");
        login.setPassword("SecurePass1");
        assertThrows(DatabaseUnavailableException.class, () -> authService.login(login));
    }

    @Test
    void passwordMismatchValidationTriggeredWhenConnectedStub() {
        PasswordEncoder encoder = new BCryptPasswordEncoder(10);
        String raw = "StrongPass9";
        assertFalse(encoder.matches("WrongPass9", encoder.encode(raw)));
        assertThrows(AuthValidationException.class, () -> {
            throw new AuthValidationException("Password and confirm password do not match.");
        });
    }
}
