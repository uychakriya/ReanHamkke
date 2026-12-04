package dev.reanhamkke.user;

import dev.reanhamkke.common.ApiError;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.media.StorageService;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.UUID;

/** Each user's own profile photo. Stored under avatars/ in object storage; the profile keeps only the key. */
@Service
public class AvatarService {
    private static final Logger log = LoggerFactory.getLogger(AvatarService.class);
    public static final long MAX_BYTES = 5L * 1024 * 1024;
    private static final Map<String, String> EXT = Map.of("image/png", "png", "image/jpeg", "jpg", "image/webp", "webp");

    private final UserService users;
    private final UserMapper mapper;
    private final StorageService storage;

    public AvatarService(UserService users, UserMapper mapper, StorageService storage) {
        this.users = users;
        this.mapper = mapper;
        this.storage = storage;
    }

    @Transactional
    public UserDto upload(Long userId, MultipartFile file) {
        if (file == null || file.isEmpty()) throw invalid("Choose a photo to upload");
        if (file.getSize() > MAX_BYTES) {
            throw new ApiException(HttpStatus.PAYLOAD_TOO_LARGE, "FILE_TOO_LARGE", "Photos must be 5 MB or smaller",
                    List.of(new ApiError.FieldErrorDto("file", "Photos must be 5 MB or smaller")));
        }
        String ct = file.getContentType() == null ? "" : file.getContentType().toLowerCase(Locale.ROOT).split(";")[0].trim();
        if (!EXT.containsKey(ct)) throw invalid("Use a PNG, JPEG or WebP image");
        if (!looksLikeImage(file, ct)) throw invalid("That file isn't a valid image");

        User u = users.require(userId);
        String key = "avatars/%d/%s.%s".formatted(userId, UUID.randomUUID(), EXT.get(ct));
        try (InputStream in = file.getInputStream()) {
            storage.put(key, in, file.getSize(), ct);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        String old = u.getProfile().getAvatarKey();
        u.getProfile().setAvatarKey(key);
        u.getProfile().touch();
        deleteAfterCommit(old);
        return mapper.toDto(u);
    }

    @Transactional
    public UserDto remove(Long userId) {
        User u = users.require(userId);
        String old = u.getProfile().getAvatarKey();
        u.getProfile().setAvatarKey(null);
        u.getProfile().touch();
        deleteAfterCommit(old);
        return mapper.toDto(u);
    }

    /** Remove the old file only once the new state is saved, so a failed save never leaves a broken photo link. */
    private void deleteAfterCommit(String key) {
        if (key == null) return;
        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                try {
                    storage.delete(key);
                } catch (RuntimeException e) {
                    log.warn("Could not delete old profile photo {}: {}", key, e.getMessage());
                }
            }
        });
    }

    private static ApiException invalid(String msg) {
        return new ApiException(HttpStatus.BAD_REQUEST, "INVALID_FILE", msg, List.of(new ApiError.FieldErrorDto("file", msg)));
    }

    private static boolean looksLikeImage(MultipartFile file, String ct) {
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
            case "image/webp" -> n >= 12 && h[0] == 'R' && h[1] == 'I' && h[2] == 'F' && h[3] == 'F'
                    && h[8] == 'W' && h[9] == 'E' && h[10] == 'B' && h[11] == 'P';
            default -> false;
        };
    }
}
