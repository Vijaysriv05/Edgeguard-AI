package com.edgeguard.controller;

import com.edgeguard.dto.AuthDtos.AuthResponse;
import com.edgeguard.dto.AuthDtos.LoginRequest;
import com.edgeguard.dto.AuthDtos.RegisterRequest;
import com.edgeguard.model.UserModels.UserPublicDto;
import com.edgeguard.service.AuthService;
import com.edgeguard.service.AuthService.AuthValidationException;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import com.edgeguard.service.AuthService.EmailConflictException;
import com.edgeguard.service.AuthService.InvalidCredentialsException;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    public ResponseEntity<AuthResponse> register(@Valid @RequestBody RegisterRequest request) {
        AuthResponse response = authService.register(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @GetMapping("/me")
    public ResponseEntity<?> me(Authentication authentication) {
        if (authentication == null || authentication.getName() == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("error", "Authentication required."));
        }
        UserPublicDto user = authService.getCurrentUser(authentication.getName());
        return ResponseEntity.ok(Map.of("user", user));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, Object>> handleValidationErrors(MethodArgumentNotValidException ex) {
        Map<String, String> fieldErrors = new LinkedHashMap<>();
        String firstMessage = "Please check the highlighted form fields.";
        for (FieldError err : ex.getBindingResult().getFieldErrors()) {
            fieldErrors.putIfAbsent(err.getField(), err.getDefaultMessage());
            if ("Please check the highlighted form fields.".equals(firstMessage) && err.getDefaultMessage() != null) {
                firstMessage = err.getDefaultMessage();
            }
        }
        return ResponseEntity.badRequest().body(Map.of(
            "error", firstMessage,
            "fieldErrors", fieldErrors
        ));
    }

    @ExceptionHandler(AuthValidationException.class)
    public ResponseEntity<Map<String, String>> handleAuthValidation(AuthValidationException ex) {
        return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(EmailConflictException.class)
    public ResponseEntity<Map<String, String>> handleConflict(EmailConflictException ex) {
        return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(InvalidCredentialsException.class)
    public ResponseEntity<Map<String, String>> handleInvalidCredentials(InvalidCredentialsException ex) {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(DatabaseUnavailableException.class)
    public ResponseEntity<Map<String, String>> handleDbUnavailable(DatabaseUnavailableException ex) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(org.springframework.dao.DataAccessException.class)
    public ResponseEntity<Map<String, String>> handleMongoDataError(org.springframework.dao.DataAccessException ex) {
        return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE)
            .body(Map.of("error", "MongoDB Atlas operation failed: " + ex.getMostSpecificCause().getMessage()));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<Map<String, String>> handleUnexpected(Exception ex) {
        String msg = ex.getMessage() != null && !ex.getMessage().isBlank()
            ? ex.getMessage()
            : "Unexpected authentication error.";
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", msg));
    }
}
