package dev.reanhamkke.media;

import dev.reanhamkke.common.ApiError;
import dev.reanhamkke.common.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.time.LocalDate;
import java.util.*;

@Service
public class MediaService {
    public static final long MAX_BYTES = 10L * 1024 * 1024;
    public static final long MAX_DOCUMENT_BYTES = 50L * 1024 * 1024;
    private static final Map<String, MediaAsset.Type> ALLOWED = Map.ofEntries(
            Map.entry("application/pdf", MediaAsset.Type.DOCUMENT),
            Map.entry("image/png", MediaAsset.Type.IMAGE),
            Map.entry("image/jpeg", MediaAsset.Type.IMAGE),
            Map.entry("image/webp", MediaAsset.Type.IMAGE),
            Map.entry("audio/mpeg", MediaAsset.Type.AUDIO),
            Map.entry("audio/wav", MediaAsset.Type.AUDIO),
            Map.entry("audio/x-wav", MediaAsset.Type.AUDIO),
            Map.entry("audio/ogg", MediaAsset.Type.AUDIO),
            Map.entry("audio/mp4", MediaAsset.Type.AUDIO),
            Map.entry("audio/x-m4a", MediaAsset.Type.AUDIO),
            Map.entry("audio/m4a", MediaAsset.Type.AUDIO));
    private static final Map<String, String> EXT = Map.ofEntries(
            Map.entry("image/png", "png"), Map.entry("image/jpeg", "jpg"), Map.entry("image/webp", "webp"),
            Map.entry("audio/mpeg", "mp3"), Map.entry("audio/wav", "wav"), Map.entry("audio/x-wav", "wav"),
            Map.entry("audio/ogg", "ogg"), Map.entry("audio/mp4", "m4a"), Map.entry("audio/x-m4a", "m4a"),
            Map.entry("audio/m4a", "m4a"), Map.entry("application/pdf", "pdf"));
    private static final String ALLOWED_TYPES_MESSAGE =
            "Allowed: PNG, JPEG, WebP images and MP3, WAV, OGG, M4A audio (up to 10 MB); PDF documents (up to 50 MB)";

    private final MediaAssetRepository repo;
    private final StorageService storage;
    private final JdbcTemplate jdbc;

    public MediaService(MediaAssetRepository repo, StorageService storage, JdbcTemplate jdbc) {
        this.repo = repo;
        this.storage = storage;
        this.jdbc = jdbc;
    }

    public String urlFor(Long mediaId) {
        if (mediaId == null) return null;
        return repo.findById(mediaId).map(m -> storage.publicUrl(m.getStorageKey())).orElse(null);
    }

    public MediaDto toDto(MediaAsset m) {
        return new MediaDto(m.getId(), m.getType().name(), m.getFilename(), m.getContentType(), m.getSizeBytes(),
                storage.publicUrl(m.getStorageKey()), m.getAltText(), m.getCreatedAt());
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<MediaDto> list(String type) {
        List<MediaAsset> list = type == null || type.isBlank() ? repo.findAllByOrderByCreatedAtDesc()
                : repo.findByTypeOrderByCreatedAtDesc(parseType(type));
        return list.stream().map(this::toDto).toList();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public MediaDto upload(MultipartFile file, String altText, Long uploadedBy) {
        if (file == null || file.isEmpty()) throw invalid("file", "File is required");
        String ct = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT).split(";")[0].trim();
        MediaAsset.Type type = ALLOWED.get(ct);
        if (type == null) {
            throw invalid("file", "Unsupported file type. " + ALLOWED_TYPES_MESSAGE);
        }
        if (type == MediaAsset.Type.DOCUMENT && file.getSize() > MAX_DOCUMENT_BYTES) {
            throw invalid("file", "PDF exceeds the 50 MB limit");
        }
        if (type != MediaAsset.Type.DOCUMENT && file.getSize() > MAX_BYTES) {
            throw invalid("file", "Images and audio must be 10 MB or smaller");
        }
        if (!signatureMatches(file, ct)) throw invalid("file", "File content does not match its declared type");
        String original = sanitize(Optional.ofNullable(file.getOriginalFilename()).orElse("upload"));
        LocalDate d = LocalDate.now();
        String key = "%s/%d/%02d/%s.%s".formatted(type.name().toLowerCase(Locale.ROOT), d.getYear(), d.getMonthValue(),
                UUID.randomUUID(), EXT.get(ct));
        try (InputStream in = file.getInputStream()) {
            storage.put(key, in, file.getSize(), ct);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        MediaAsset m = repo.save(new MediaAsset(type, original, key, ct, file.getSize(),
                altText == null || altText.isBlank() ? null : altText.trim(), uploadedBy));
        return toDto(m);
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional
    public void delete(Long id) {
        MediaAsset m = repo.findById(id).orElseThrow(() -> ApiException.notFound("Media"));
        Integer refs = jdbc.queryForObject("""
                SELECT (SELECT count(*) FROM lesson_media WHERE media_id = ?)
                     + (SELECT count(*) FROM lesson_sections WHERE media_id = ?)
                """, Integer.class, id, id);
        Integer bookRefs = jdbc.queryForObject(
                "SELECT count(*) FROM books WHERE cover_media_id = ? OR file_media_id = ?", Integer.class, id, id);
        if ((refs != null && refs > 0) || (bookRefs != null && bookRefs > 0)) {
            int lessonsN = refs == null ? 0 : refs;
            int booksN = bookRefs == null ? 0 : bookRefs;
            String where = lessonsN > 0 && booksN > 0 ? lessonsN + " lesson item(s) and " + booksN + " book(s)"
                    : lessonsN > 0 ? lessonsN + " lesson item(s)" : booksN + " book(s)";
            throw new ApiException(HttpStatus.CONFLICT, "MEDIA_IN_USE", "This file is used by " + where
                    + ". Remove it from there first.");
        }
        repo.delete(m);
        repo.flush();
        storage.delete(m.getStorageKey());
    }

    private static MediaAsset.Type parseType(String t) {
        try {
            return MediaAsset.Type.valueOf(t.toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException e) {
            throw ApiException.badRequest("type must be IMAGE, AUDIO or DOCUMENT");
        }
    }

    private static ApiException invalid(String field, String msg) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE", msg, List.of(new ApiError.FieldErrorDto(field, msg)));
    }

    private static String sanitize(String name) {
        String base = name.replace('\\', '/');
        base = base.substring(base.lastIndexOf('/') + 1).replaceAll("[^\\p{L}\\p{N}._ -]", "_");
        return base.length() > 200 ? base.substring(0, 200) : base;
    }

    /** Light magic-byte check so a renamed script can't pass as an image/audio/PDF file. */
    private static boolean signatureMatches(MultipartFile file, String ct) {
        byte[] h = new byte[12];
        int n;
        try (InputStream in = file.getInputStream()) {
            n = in.readNBytes(h, 0, h.length);
        } catch (IOException e) {
            return false;
        }
        if (n < 4) return false;
        return switch (ct) {
            case "image/png" -> (h[0] & 0xff) == 0x89 && h[1] == 'P' && h[2] == 'N' && h[3] == 'G';
            case "image/jpeg" -> (h[0] & 0xff) == 0xFF && (h[1] & 0xff) == 0xD8;
            case "image/webp", "audio/wav", "audio/x-wav" -> h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F';
            case "audio/ogg" -> h[0] == 'O' && h[1] == 'g' && h[2] == 'g' && h[3] == 'S';
            case "audio/mpeg" -> (h[0] == 'I' && h[1] == 'D' && h[2] == '3') || ((h[0] & 0xff) == 0xFF && (h[1] & 0xE0) == 0xE0);
            case "audio/mp4", "audio/x-m4a", "audio/m4a" -> n >= 8 && h[4] == 'f' && h[5] == 't' && h[6] == 'y' && h[7] == 'p';
            case "application/pdf" -> h[0] == '%' && h[1] == 'P' && h[2] == 'D' && h[3] == 'F';
            default -> false;
        };
    }
}
