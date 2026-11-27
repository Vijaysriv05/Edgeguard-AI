package com.edgeguard.service;

import com.edgeguard.model.SecurityEventModels.SecurityEventRecord;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.List;
import java.util.Map;

/**
 * Strictly optional Gemini REST natural-language incident briefing helper.
 * Core multimodal sensor fusion runs deterministically without requiring any Gemini API key.
 */
@Service
public class GeminiExplainerService {

    @Value("${edgeguard.gemini.api-key:}")
    private String geminiApiKey;

    private final ObjectMapper mapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
        .connectTimeout(Duration.ofSeconds(10))
        .build();

    public Map<String, Object> explainEvent(SecurityEventRecord event) {
        String key = geminiApiKey == null ? "" : geminiApiKey.trim();
        if (key.isEmpty()) {
            return Map.of(
                "available", false,
                "briefing", "Optional Gemini API key is not configured. EdgeGuard AI continues operating fully using the deterministic multimodal sensor-fusion engine."
            );
        }

        String prompt = String.join("\n",
            "You are assisting an operator in EdgeGuard AI (Edge-Based Smart Security Using Multi-Modal Sensor Fusion).",
            "Summarize the following deterministic sensor-fusion event in 3 concise, factual sentences for an academic evaluation & security operator log.",
            "Do not invent hardware capabilities or claim a trained neural model produced the score; reference the exact sensor readings and fusion outcome.",
            "",
            "Event Code: " + event.getEventCode(),
            "Classification: " + event.getAnalysis().getClassification() + " (Threat Score: " + event.getAnalysis().getThreatScore() + "/100, Confidence: " + event.getAnalysis().getConfidence() + "%)",
            "PIR Motion: " + event.getReading().getPir().getIntensity() + "% (Detected: " + event.getReading().getPir().isMotionDetected() + ")",
            "Acoustic: " + event.getReading().getAcoustic().getDecibels() + " dB (Class: " + event.getReading().getAcoustic().getClassification() + ")",
            "Vibration: " + event.getReading().getVibration().getIntensity() + "% (Tampering: " + event.getReading().getVibration().isTamperingDetected() + ")",
            "Fusion Explanation: " + event.getAnalysis().getExplanation()
        );

        try {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/gemini-4-hydrogen:generateContent?key=" + key;
            String body = mapper.writeValueAsString(Map.of(
                "contents", List.of(Map.of("parts", List.of(Map.of("text", prompt))))
            ));

            HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(15))
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                JsonNode root = mapper.readTree(resp.body());
                String text = root.path("candidates").path(0).path("content").path("parts").path(0).path("text").asText("");
                return Map.of(
                    "available", true,
                    "modelUsed", "gemini-4-hydrogen",
                    "briefing", text.isBlank() ? event.getAnalysis().getExplanation() : text.trim()
                );
            }
        } catch (Exception ignored) {}

        return Map.of(
            "available", false,
            "briefing", event.getAnalysis().getExplanation()
        );
    }
}
