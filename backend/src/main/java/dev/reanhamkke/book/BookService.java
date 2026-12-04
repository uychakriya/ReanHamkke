package dev.reanhamkke.book;

import dev.reanhamkke.book.BookDtos.*;
import dev.reanhamkke.common.ApiError;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.language.Language;
import dev.reanhamkke.language.LanguageRepository;
import dev.reanhamkke.language.LearningLevel;
import dev.reanhamkke.language.LearningLevelRepository;
import dev.reanhamkke.media.MediaAsset;
import dev.reanhamkke.media.MediaAssetRepository;
import dev.reanhamkke.media.StorageService;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
@Transactional
public class BookService {
    private final BookRepository books;
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final MediaAssetRepository mediaRepo;
    private final StorageService storage;

    public BookService(BookRepository books, LanguageRepository languages, LearningLevelRepository levels,
                       MediaAssetRepository mediaRepo, StorageService storage) {
        this.books = books;
        this.languages = languages;
        this.levels = levels;
        this.mediaRepo = mediaRepo;
        this.storage = storage;
    }

    // ---------- learner (PUBLISHED only) ----------

    @Transactional(readOnly = true)
    public List<BookDto> published(String languageCode) {
        Language lang = languages.findByCode(languageCode == null || languageCode.isBlank() ? "ko" : languageCode)
                .filter(Language::isActive).orElseThrow(() -> ApiException.notFound("Language"));
        List<Book> list = books.findByLanguageIdAndStatusOrderByOrderIndexAscTitleAsc(lang.getId(), ContentStatus.PUBLISHED);
        Refs refs = refs(list);
        return list.stream().map(b -> toDto(b, refs)).toList();
    }

    @Transactional(readOnly = true)
    public BookDto publishedBook(Long id) {
        Book b = books.findByIdAndStatus(id, ContentStatus.PUBLISHED).orElseThrow(() -> ApiException.notFound("Book"));
        return toDto(b, refs(List.of(b)));
    }

    // ---------- admin ----------

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public List<AdminBookDto> adminList(ContentStatus status, String q) {
        List<Book> list = books.search(status, q == null ? "" : q.trim().toLowerCase(Locale.ROOT));
        Refs refs = refs(list);
        return list.stream().map(b -> toAdminDto(b, refs)).toList();
    }

    @PreAuthorize("hasRole('ADMIN')")
    @Transactional(readOnly = true)
    public AdminBookDto adminGet(Long id) {
        return toAdminDto(require(id));
    }

    @PreAuthorize("hasRole('ADMIN')")
    public AdminBookDto create(BookUpsert req) {
        Book b = new Book();
        b.setStatus(ContentStatus.DRAFT);
        apply(b, req);
        if (req.orderIndex() == null) b.setOrderIndex(books.maxOrderIndex(req.languageId()) + 1);
        return toAdminDto(books.saveAndFlush(b));
    }

    @PreAuthorize("hasRole('ADMIN')")
    public AdminBookDto update(Long id, BookUpsert req) {
        Book b = require(id);
        apply(b, req);
        b.touch();
        return toAdminDto(books.saveAndFlush(b));
    }

    @PreAuthorize("hasRole('ADMIN')")
    public AdminBookDto setStatus(Long id, ContentStatus status) {
        Book b = require(id);
        b.setStatus(status);
        b.touch();
        return toAdminDto(books.saveAndFlush(b));
    }

    private Book require(Long id) {
        return books.findById(id).orElseThrow(() -> ApiException.notFound("Book"));
    }

    private void apply(Book b, BookUpsert req) {
        languages.findById(req.languageId()).orElseThrow(() -> ApiException.notFound("Language"));
        if (req.levelId() != null) {
            LearningLevel level = levels.findById(req.levelId()).orElseThrow(() -> ApiException.notFound("Level"));
            if (!level.getLanguageId().equals(req.languageId())) {
                throw validation("levelId", "Level does not belong to the selected language");
            }
        }
        boolean rights = Boolean.TRUE.equals(req.rightsConfirmed());
        if (req.coverMediaId() != null) requireMedia(req.coverMediaId(), MediaAsset.Type.IMAGE, "coverMediaId",
                "Cover must be an image");
        if (req.fileMediaId() != null) {
            requireMedia(req.fileMediaId(), MediaAsset.Type.DOCUMENT, "fileMediaId", "Book file must be a PDF document");
            if (!rights) {
                String msg = "Confirm you have the right to share this file with learners before attaching it";
                throw new ApiException(HttpStatus.BAD_REQUEST, "RIGHTS_NOT_CONFIRMED", msg,
                        List.of(new ApiError.FieldErrorDto("rightsConfirmed", msg)));
            }
        }
        String url = blankToNull(req.externalUrl());
        if (url != null && !isAbsoluteHttps(url)) throw validation("externalUrl", "must be an absolute https:// URL");

        b.setLanguageId(req.languageId());
        b.setLevelId(req.levelId());
        b.setTitle(req.title().trim());
        b.setSubtitle(blankToNull(req.subtitle()));
        b.setAuthor(blankToNull(req.author()));
        b.setPublisher(blankToNull(req.publisher()));
        b.setDescription(blankToNull(req.description()));
        b.setCoverMediaId(req.coverMediaId());
        b.setFileMediaId(req.fileMediaId());
        b.setExternalUrl(url);
        b.setRightsConfirmed(rights);
        if (req.orderIndex() != null) b.setOrderIndex(req.orderIndex());
    }

    private void requireMedia(Long id, MediaAsset.Type type, String field, String message) {
        MediaAsset m = mediaRepo.findById(id).orElseThrow(() -> ApiException.notFound("Media"));
        if (m.getType() != type) throw validation(field, message);
    }

    private static boolean isAbsoluteHttps(String url) {
        try {
            URI u = new URI(url);
            return "https".equalsIgnoreCase(u.getScheme()) && u.getHost() != null && !u.getHost().isBlank();
        } catch (URISyntaxException e) {
            return false;
        }
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s.trim();
    }

    private static ApiException validation(String field, String message) {
        return new ApiException(HttpStatus.BAD_REQUEST, "VALIDATION_FAILED", "Request validation failed",
                List.of(new ApiError.FieldErrorDto(field, message)));
    }

    // ---------- mapping ----------

    private record Refs(Map<Long, LearningLevel> levels, Map<Long, MediaAsset> media) {}

    private Refs refs(Collection<Book> list) {
        Set<Long> levelIds = new HashSet<>();
        Set<Long> mediaIds = new HashSet<>();
        for (Book b : list) {
            if (b.getLevelId() != null) levelIds.add(b.getLevelId());
            if (b.getCoverMediaId() != null) mediaIds.add(b.getCoverMediaId());
            if (b.getFileMediaId() != null) mediaIds.add(b.getFileMediaId());
        }
        return new Refs(
                levels.findAllById(levelIds).stream().collect(Collectors.toMap(LearningLevel::getId, Function.identity())),
                mediaRepo.findAllById(mediaIds).stream().collect(Collectors.toMap(MediaAsset::getId, Function.identity())));
    }

    private String url(MediaAsset m) {
        return m == null ? null : storage.publicUrl(m.getStorageKey());
    }

    private BookDto toDto(Book b, Refs r) {
        LearningLevel level = b.getLevelId() == null ? null : r.levels().get(b.getLevelId());
        MediaAsset cover = b.getCoverMediaId() == null ? null : r.media().get(b.getCoverMediaId());
        MediaAsset file = b.getFileMediaId() == null ? null : r.media().get(b.getFileMediaId());
        return new BookDto(b.getId(), b.getTitle(), b.getSubtitle(), b.getAuthor(), b.getPublisher(),
                level == null ? null : level.getCode(), level == null ? null : level.getName(), b.getDescription(),
                url(cover), url(file), file == null ? null : file.getContentType(),
                file == null ? null : file.getSizeBytes(), b.getExternalUrl(), b.getOrderIndex());
    }

    private AdminBookDto toAdminDto(Book b) {
        return toAdminDto(b, refs(List.of(b)));
    }

    private AdminBookDto toAdminDto(Book b, Refs r) {
        BookDto d = toDto(b, r);
        return new AdminBookDto(d.id(), d.title(), d.subtitle(), d.author(), d.publisher(), d.levelCode(),
                d.levelName(), d.description(), d.coverUrl(), d.fileUrl(), d.fileContentType(), d.fileSizeBytes(),
                d.externalUrl(), d.orderIndex(), b.getLanguageId(), b.getLevelId(), b.getCoverMediaId(),
                b.getFileMediaId(), b.isRightsConfirmed(), b.getStatus(), b.getCreatedAt(), b.getUpdatedAt());
    }
}
