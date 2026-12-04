package dev.reanhamkke.media;

import java.time.Instant;

public record MediaDto(Long id, String type, String filename, String contentType, long sizeBytes, String url,
                       String altText, Instant createdAt) {}
