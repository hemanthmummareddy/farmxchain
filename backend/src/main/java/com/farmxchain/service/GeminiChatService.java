package com.farmxchain.service;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.farmxchain.dto.AIChatRequest;
import com.farmxchain.dto.AIChatResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientResponseException;
import org.springframework.web.server.ResponseStatusException;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

@Service
public class GeminiChatService {

    private static final int MAX_IMAGE_BASE64_LENGTH = 14_000_000;
    private static final String SYSTEM_INSTRUCTIONS =
            "You are FarmChainX Krishi AI, a careful agricultural assistant. "
                    + "Give practical, clearly structured advice, mention uncertainty, and "
                    + "recommend local expert confirmation for serious crop disease or chemical use. "
                    + "Do not invent sources, citations, or document names. Reply in %s.";

    private final RestClient restClient = RestClient.create("https://generativelanguage.googleapis.com");
    private final ObjectMapper objectMapper;

    @Value("${GEMINI_API_KEY:}")
    private String apiKey;

    @Value("${farmxchain.ai.gemini.model:gemini-2.5-flash}")
    private String model;

    public GeminiChatService(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public AIChatResponse respond(AIChatRequest request) {
        if (request == null || request.message() == null || request.message().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "A message is required.");
        }
        if (request.message().length() > 10_000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The message is too long.");
        }
        if (apiKey == null || apiKey.isBlank()) {
            throw new ResponseStatusException(
                    HttpStatus.SERVICE_UNAVAILABLE,
                    "The AI service is not configured. Set GEMINI_API_KEY on the backend."
            );
        }

        String language = normalizeLanguage(request.language());
        List<Map<String, Object>> contents = new ArrayList<>();
        if (request.conversationContext() != null) {
            request.conversationContext().stream()
                    .filter(context -> context != null
                            && context.content() != null
                            && !context.content().isBlank()
                            && context.content().length() <= 10_000)
                    .skip(Math.max(0, request.conversationContext().size() - 20))
                    .forEach(context -> {
                        String role = "assistant".equalsIgnoreCase(context.role()) ? "model" : "user";
                        contents.add(Map.of(
                                "role", role,
                                "parts", List.of(Map.of("text", context.content()))
                        ));
                    });
        }

        List<Map<String, Object>> currentParts = new ArrayList<>();
        String prompt = request.message().trim();
        if (request.image() != null) {
            validateImage(request.image());
            prompt = "Analyze the attached crop image for the farmer. " + prompt
                    + "\nReturn strict JSON only with these fields: "
                    + "{\"condition\":\"\",\"confidence\":\"\",\"organic way\":\"\","
                    + "\"chemicals advised\":\"\",\"advice\":\"\"}. "
                    + "Do not claim certainty beyond what the image supports.";
            currentParts.add(Map.of("inlineData", Map.of(
                    "mimeType", request.image().mimeType(),
                    "data", request.image().dataBase64()
            )));
        }
        currentParts.add(Map.of("text", prompt));
        contents.add(Map.of("role", "user", "parts", currentParts));

        Map<String, Object> payload = Map.of(
                "systemInstruction", Map.of(
                        "parts", List.of(Map.of("text", SYSTEM_INSTRUCTIONS.formatted(language)))
                ),
                "contents", contents,
                "generationConfig", Map.of("temperature", 0.3, "maxOutputTokens", 1400)
        );

        JsonNode providerResponse;
        try {
            providerResponse = restClient.post()
                    .uri(uriBuilder -> uriBuilder
                            .path("/v1beta/models/{model}:generateContent")
                            .queryParam("key", apiKey)
                            .build(model))
                    .body(payload)
                    .retrieve()
                    .body(JsonNode.class);
        } catch (RestClientResponseException exception) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_GATEWAY,
                    "The Gemini service returned HTTP " + exception.getStatusCode().value()
            );
        }

        String answer = extractAnswer(providerResponse);
        Map<String, String> diagnosis = request.image() == null
                ? null
                : parseDiagnosis(answer);
        if (diagnosis != null) {
            answer = formatDiagnosis(diagnosis, answer);
        }
        String conversationId = request.conversationId() == null
                || request.conversationId().isBlank()
                ? UUID.randomUUID().toString()
                : request.conversationId();

        return new AIChatResponse(answer, conversationId, List.of(), diagnosis);
    }

    private String normalizeLanguage(String language) {
        if (language == null || language.isBlank()) {
            return "English";
        }
        String normalized = language.trim().toLowerCase(Locale.ROOT);
        return switch (normalized) {
            case "english" -> "English";
            case "telugu" -> "Telugu";
            case "hindi" -> "Hindi";
            default -> throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "Supported languages are English, Telugu, and Hindi."
            );
        };
    }

    private void validateImage(AIChatRequest.Image image) {
        if (image.mimeType() == null || !image.mimeType().toLowerCase(Locale.ROOT).startsWith("image/")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The attachment must be an image.");
        }
        if (image.dataBase64() == null
                || image.dataBase64().isBlank()
                || image.dataBase64().length() > MAX_IMAGE_BASE64_LENGTH) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "The attached image is invalid or too large.");
        }
    }

    private String extractAnswer(JsonNode response) {
        JsonNode parts = response == null
                ? null
                : response.path("candidates").path(0).path("content").path("parts");
        if (parts == null || !parts.isArray()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI service returned no answer.");
        }
        StringBuilder answer = new StringBuilder();
        for (JsonNode part : parts) {
            if (part.hasNonNull("text")) {
                if (!answer.isEmpty()) answer.append('\n');
                answer.append(part.get("text").asText());
            }
        }
        if (answer.isEmpty()) {
            throw new ResponseStatusException(HttpStatus.BAD_GATEWAY, "The AI service returned no answer.");
        }
        return answer.toString().trim();
    }

    private Map<String, String> parseDiagnosis(String answer) {
        String json = answer.replaceFirst("^```(?:json)?\\s*", "").replaceFirst("\\s*```$", "").trim();
        try {
            JsonNode diagnosisNode = objectMapper.readTree(json);
            if (!diagnosisNode.isObject() || !diagnosisNode.hasNonNull("condition")) {
                return null;
            }
            Map<String, String> diagnosis = new LinkedHashMap<>();
            for (String field : List.of(
                    "condition", "confidence", "organic way", "chemicals advised", "advice"
            )) {
                if (diagnosisNode.hasNonNull(field)) {
                    diagnosis.put(field, diagnosisNode.get(field).asText());
                }
            }
            return diagnosis;
        } catch (JsonProcessingException ignored) {
            return null;
        }
    }

    private String formatDiagnosis(Map<String, String> diagnosis, String rawAnswer) {
        String condition = diagnosis.get("condition");
        if ("Not a Crop".equalsIgnoreCase(condition)) {
            return "### Image result\n\nThis image does not appear to show a crop. Please upload a clear crop or leaf photo.";
        }
        StringBuilder formatted = new StringBuilder("### Diagnosis\n\n**")
                .append(condition)
                .append("**");
        appendField(formatted, "Confidence", diagnosis.get("confidence"));
        appendField(formatted, "Organic treatment", diagnosis.get("organic way"));
        appendField(formatted, "Chemical options", diagnosis.get("chemicals advised"));
        appendField(formatted, "Advice", diagnosis.get("advice"));
        return formatted.length() > "### Diagnosis\n\n**".length()
                ? formatted.toString()
                : rawAnswer;
    }

    private void appendField(StringBuilder answer, String label, String value) {
        if (value != null && !value.isBlank()) {
            answer.append("\n\n**").append(label).append(":** ").append(value);
        }
    }
}
