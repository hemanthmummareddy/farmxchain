package com.farmxchain.dto;

import java.util.List;
import java.util.Map;

public record AIChatResponse(
        String answer,
        String conversationId,
        List<Source> sources,
        Map<String, String> diagnosis
) {
    public record Source(
            String documentTitle,
            String organization,
            String page,
            String section,
            String url
    ) {}
}
