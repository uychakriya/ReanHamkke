package dev.reanhamkke.media;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "media_assets")
public class MediaAsset extends BaseEntity {
    public enum Type { IMAGE, AUDIO, DOCUMENT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Type type;
    @Column(nullable = false)
    private String filename;
    @Column(name = "storage_key", nullable = false, unique = true)
    private String storageKey;
    @Column(name = "content_type", nullable = false)
    private String contentType;
    @Column(name = "size_bytes", nullable = false)
    private long sizeBytes;
    @Column(name = "alt_text")
    private String altText;
    @Column(name = "uploaded_by")
    private Long uploadedBy;

    protected MediaAsset() {}

    public MediaAsset(Type type, String filename, String storageKey, String contentType, long sizeBytes,
                      String altText, Long uploadedBy) {
        this.type = type;
        this.filename = filename;
        this.storageKey = storageKey;
        this.contentType = contentType;
        this.sizeBytes = sizeBytes;
        this.altText = altText;
        this.uploadedBy = uploadedBy;
    }

    public Long getId() { return id; }
    public Type getType() { return type; }
    public String getFilename() { return filename; }
    public String getStorageKey() { return storageKey; }
    public String getContentType() { return contentType; }
    public long getSizeBytes() { return sizeBytes; }
    public String getAltText() { return altText; }
}
