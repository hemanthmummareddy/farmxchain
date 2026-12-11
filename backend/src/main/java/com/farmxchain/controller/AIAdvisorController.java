package com.farmxchain.controller;

import com.farmxchain.dto.AIChatRequest;
import com.farmxchain.dto.AIChatResponse;
import com.farmxchain.model.Role;
import com.farmxchain.model.User;
import com.farmxchain.repository.UserRepository;
import com.farmxchain.service.GeminiChatService;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/ai")
public class AIAdvisorController {

    private final GeminiChatService geminiChatService;
    private final UserRepository userRepository;

    public AIAdvisorController(GeminiChatService geminiChatService, UserRepository userRepository) {
        this.geminiChatService = geminiChatService;
        this.userRepository = userRepository;
    }

    @PostMapping("/chat")
    public ResponseEntity<AIChatResponse> chat(
            @RequestBody AIChatRequest request,
            @AuthenticationPrincipal String authenticatedUniqueId
    ) {
        User farmer = userRepository.findByUniqueId(authenticatedUniqueId)
                .orElseThrow(() -> new org.springframework.web.server.ResponseStatusException(
                        HttpStatus.UNAUTHORIZED,
                        "Authenticated farmer account was not found."
                ));
        if (farmer.getRole() != Role.FARMER) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
        }
        return ResponseEntity.ok(geminiChatService.respond(request));
    }
}
