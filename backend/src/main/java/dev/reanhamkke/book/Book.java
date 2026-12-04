package dev.reanhamkke.book;

import dev.reanhamkke.common.BaseEntity;
import dev.reanhamkke.common.ContentStatus;
import jakarta.persistence.*;

/** A recommended book. Media (cover, PDF) are referenced by id; files live in object storage. */
@Entity
@Table(name = "books")
public class Book extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "language_id", nullable = false)
    private Long languageId;
    @Column(name = "level_id")
    private Long levelId;
    @Column(nullable = false)
    private String title;
    private String subtitle;
    private String author;
    private String publisher;
    private String description;
    @Column(name = "cover_media_id")
    private Long coverMediaId;
    @Column(name = "file_media_id")
    private Long fileMediaId;
    @Column(name = "external_url")
    private String externalUrl;
    @Column(name = "rights_confirmed", nullable = false)
    private boolean rightsConfirmed;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ContentStatus status = ContentStatus.DRAFT;
    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    public Long getId() { return id; }
    public Long getLanguageId() { return languageId; }
    public void setLanguageId(Long languageId) { this.languageId = languageId; }
    public Long getLevelId() { return levelId; }
    public void setLevelId(Long levelId) { this.levelId = levelId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }
    public String getAuthor() { return author; }
    public void setAuthor(String author) { this.author = author; }
    public String getPublisher() { return publisher; }
    public void setPublisher(String publisher) { this.publisher = publisher; }
    public String getDescription() { return description; }
    public void setDescription(String description) { this.description = description; }
    public Long getCoverMediaId() { return coverMediaId; }
    public void setCoverMediaId(Long coverMediaId) { this.coverMediaId = coverMediaId; }
    public Long getFileMediaId() { return fileMediaId; }
    public void setFileMediaId(Long fileMediaId) { this.fileMediaId = fileMediaId; }
    public String getExternalUrl() { return externalUrl; }
    public void setExternalUrl(String externalUrl) { this.externalUrl = externalUrl; }
    public boolean isRightsConfirmed() { return rightsConfirmed; }
    public void setRightsConfirmed(boolean rightsConfirmed) { this.rightsConfirmed = rightsConfirmed; }
    public ContentStatus getStatus() { return status; }
    public void setStatus(ContentStatus status) { this.status = status; }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
}
