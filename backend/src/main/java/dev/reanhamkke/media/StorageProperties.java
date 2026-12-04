package dev.reanhamkke.media;

import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app.storage")
public record StorageProperties(String provider, String localDir, S3 s3) {
    public record S3(String bucket, String region, String endpoint, String accessKey, String secretKey,
                     String publicBaseUrl) {}
}
