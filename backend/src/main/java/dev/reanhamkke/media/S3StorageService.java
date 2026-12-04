package dev.reanhamkke.media;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Service;
import software.amazon.awssdk.auth.credentials.AwsBasicCredentials;
import software.amazon.awssdk.auth.credentials.DefaultCredentialsProvider;
import software.amazon.awssdk.auth.credentials.StaticCredentialsProvider;
import software.amazon.awssdk.core.sync.RequestBody;
import software.amazon.awssdk.regions.Region;
import software.amazon.awssdk.services.s3.S3Client;
import software.amazon.awssdk.services.s3.S3ClientBuilder;
import software.amazon.awssdk.services.s3.S3Configuration;

import java.io.InputStream;
import java.net.URI;

/** S3-compatible storage (AWS S3 or MinIO). Enabled with STORAGE_PROVIDER=s3. */
@Service
@ConditionalOnProperty(prefix = "app.storage", name = "provider", havingValue = "s3")
public class S3StorageService implements StorageService {
    private static final org.slf4j.Logger log = org.slf4j.LoggerFactory.getLogger(S3StorageService.class);
    private final S3Client s3;
    private final String bucket;
    private final String publicBase;

    public S3StorageService(StorageProperties props) {
        StorageProperties.S3 cfg = props.s3();
        S3ClientBuilder b = S3Client.builder().region(Region.of(cfg.region()));
        if (cfg.accessKey() != null && !cfg.accessKey().isBlank()) {
            b.credentialsProvider(StaticCredentialsProvider.create(
                    AwsBasicCredentials.create(cfg.accessKey(), cfg.secretKey())));
        } else {
            b.credentialsProvider(DefaultCredentialsProvider.create());
        }
        boolean custom = cfg.endpoint() != null && !cfg.endpoint().isBlank();
        if (custom) {
            b.endpointOverride(URI.create(cfg.endpoint()))
                    .serviceConfiguration(S3Configuration.builder().pathStyleAccessEnabled(true).build());
        }
        this.s3 = b.build();
        this.bucket = cfg.bucket();
        ensureBucket();
        if (cfg.publicBaseUrl() != null && !cfg.publicBaseUrl().isBlank()) {
            this.publicBase = cfg.publicBaseUrl().replaceAll("/+$", "");
        } else if (custom) {
            this.publicBase = cfg.endpoint().replaceAll("/+$", "") + "/" + bucket;
        } else {
            this.publicBase = "https://" + bucket + ".s3." + cfg.region() + ".amazonaws.com";
        }
    }

    /** Creates the bucket on first start (handy for a fresh MinIO); failures are logged, not fatal. */
    private void ensureBucket() {
        try {
            s3.headBucket(r -> r.bucket(bucket));
        } catch (software.amazon.awssdk.services.s3.model.NoSuchBucketException e) {
            s3.createBucket(r -> r.bucket(bucket));
            log.info("Created storage bucket {}", bucket);
        } catch (RuntimeException e) {
            log.warn("Could not verify storage bucket {}: {}", bucket, e.getMessage());
        }
    }

    @Override
    public void put(String key, InputStream data, long size, String contentType) {
        s3.putObject(r -> r.bucket(bucket).key(key).contentType(contentType), RequestBody.fromInputStream(data, size));
    }

    @Override
    public void delete(String key) {
        s3.deleteObject(r -> r.bucket(bucket).key(key));
    }

    @Override
    public String publicUrl(String key) {
        return publicBase + "/" + key;
    }
}
