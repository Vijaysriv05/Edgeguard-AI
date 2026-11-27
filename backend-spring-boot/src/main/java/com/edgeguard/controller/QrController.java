package com.edgeguard.controller;

import com.edgeguard.dto.QrDtos.QrGenerateRequest;
import com.edgeguard.dto.QrDtos.QrScanRequest;
import com.edgeguard.service.AuthService.DatabaseUnavailableException;
import com.edgeguard.service.QrService;
import com.edgeguard.service.QrService.QrExpiredException;
import com.edgeguard.service.QrService.QrNotFoundException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.URI;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Enumeration;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@RestController
@RequestMapping("/api/qr")
public class QrController {

    private final QrService qrService;

    public QrController(QrService qrService) {
        this.qrService = qrService;
    }

    @PostMapping("/generate")
    public ResponseEntity<Map<String, Object>> generate(@RequestBody(required = false) QrGenerateRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(qrService.generateSession(request));
    }

    @PostMapping("/scan")
    public ResponseEntity<Map<String, Object>> scan(@Valid @RequestBody QrScanRequest request) {
        return ResponseEntity.ok(qrService.scanAndVerify(request));
    }

    @GetMapping("/status/{token}")
    public ResponseEntity<Map<String, Object>> status(@PathVariable String token) {
        return ResponseEntity.ok(qrService.getSessionStatus(token));
    }

    @GetMapping("/history")
    public ResponseEntity<Map<String, Object>> history(@RequestParam(defaultValue = "8") int limit) {
        return ResponseEntity.ok(qrService.getRecentScanLogs(limit));
    }

    @GetMapping("/network-info")
    public ResponseEntity<Map<String, Object>> networkInfo(
        @RequestParam(defaultValue = "3000") int port,
        HttpServletRequest request
    ) {
        int frontendPort = port > 0 && port <= 65535 ? port : 3000;
        String originHeader = request.getHeader("Origin");
        if (originHeader != null && !originHeader.isBlank()) {
            try {
                int originPort = URI.create(originHeader).getPort();
                if (originPort > 0) frontendPort = originPort;
            } catch (Exception ignored) {}
        }

        Set<String> ips = new LinkedHashSet<>();
        try {
            Enumeration<NetworkInterface> ifaces = NetworkInterface.getNetworkInterfaces();
            while (ifaces != null && ifaces.hasMoreElements()) {
                NetworkInterface iface = ifaces.nextElement();
                if (!iface.isUp() || iface.isLoopback() || iface.isVirtual()) continue;
                String display = iface.getDisplayName() != null ? iface.getDisplayName().toLowerCase() : "";
                if (display.contains("virtual") || display.contains("vmware") || display.contains("vbox") || display.contains("wsl") || display.contains("hyper-v")) {
                    continue;
                }
                Enumeration<InetAddress> addrs = iface.getInetAddresses();
                while (addrs.hasMoreElements()) {
                    InetAddress addr = addrs.nextElement();
                    if (addr instanceof Inet4Address && !addr.isLoopbackAddress() && addr.isSiteLocalAddress()) {
                        ips.add(addr.getHostAddress());
                    }
                }
            }
        } catch (Exception ignored) {}

        List<String> sortedIps = new ArrayList<>(ips);
        sortedIps.sort(Comparator.comparingInt(ip -> ip.startsWith("192.168.") ? 0 : (ip.startsWith("10.") ? 1 : 2)));
        final int targetPort = frontendPort;
        List<String> suggestedOrigins = sortedIps.stream()
            .map(ip -> "http://" + ip + ":" + targetPort)
            .toList();

        return ResponseEntity.ok(Map.of(
            "lanIps", sortedIps,
            "suggestedOrigins", suggestedOrigins
        ));
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException ex) {
        FieldError err = ex.getBindingResult().getFieldError();
        String msg = err != null && err.getDefaultMessage() != null
            ? err.getDefaultMessage()
            : "Invalid QR request.";
        return ResponseEntity.badRequest().body(Map.of("error", msg));
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> handleBadArg(IllegalArgumentException ex) {
        return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(QrNotFoundException.class)
    public ResponseEntity<Map<String, String>> handleNotFound(QrNotFoundException ex) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
    }

    @ExceptionHandler(QrExpiredException.class)
    public ResponseEntity<Map<String, String>> handleExpired(QrExpiredException ex) {
        return ResponseEntity.status(HttpStatus.GONE).body(Map.of("error", ex.getMessage()));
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
            : "Unexpected QR service error.";
        return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of("error", msg));
    }
}
