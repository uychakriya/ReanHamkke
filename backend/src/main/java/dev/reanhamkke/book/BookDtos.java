package dev.reanhamkke.book;

import dev.reanhamkke.common.ContentStatus;
import jakarta.validation.constraints.*;

import java.time.Instant;

public final class BookDtos {
    private BookDtos() {}

    /** What learners see (PUBLISHED books only). */
    public record BookDto(Long id, String title, String subtitle, String author, String publisher, String levelCode,
                          String levelName, String description, String coverUrl, String fileUrl,
                          String fileContentType, Long fileSizeBytes, String externalUrl, int orderIndex) {}

    public record AdminBookDto(Long id, String title, String subtitle, String author, String publisher,
                               String levelCode, String levelName, String description, String coverUrl,
                               String fileUrl, String fileContentType, Long fileSizeBytes, String externalUrl,
                               int orderIndex, Long languageId, Long levelId, Long coverMediaId, Long fileMediaId,
                               boolean rightsConfirmed, ContentStatus status, Instant createdAt, Instant updatedAt) {}

    public record BookUpsert(
            @NotNull Long languageId,
            Long levelId,
            @NotBlank @Size(max = 200) String title,
            @Size(max = 200) String subtitle,
            @Size(max = 200) String author,
            @Size(max = 200) String publisher,
            @Size(max = 2000) String description,
            Long coverMediaId,
            Long fileMediaId,
            @Size(max = 500) @Pattern(regexp = "^$|^https://\\S+$", message = "must be an absolute https:// URL")
            String externalUrl,
            Boolean rightsConfirmed,
            @Min(0) Integer orderIndex) {}
}
