package com.farmxchain.dto;

import java.util.List;

public record AIChatRequest(
        String conversationId,
        String message,
        String language,
        List<ContextMessage> conversationContext,
        Image image
) {
    public record ContextMessage(String role, String content) {}

    public record Image(String name, String mimeType, String dataBase64) {}
}
