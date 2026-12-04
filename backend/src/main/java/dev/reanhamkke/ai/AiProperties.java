package dev.reanhamkke.ai;

import org.springframework.boot.context.properties.ConfigurationProperties;

import java.time.Duration;

@ConfigurationProperties(prefix = "app.ai")
public record AiProperties(String serviceUrl, String internalToken, int rateLimitPerMinute, Duration connectTimeout,
                           Duration readTimeout) {}
