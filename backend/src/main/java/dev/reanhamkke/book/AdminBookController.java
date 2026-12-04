package dev.reanhamkke.book;

import dev.reanhamkke.book.BookDtos.*;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Book library authoring. ROLE_ADMIN via the /api/v1/admin/** URL rule and @PreAuthorize on the service. */
@RestController
@RequestMapping("/api/v1/admin/books")
public class AdminBookController {
    private final BookService books;

    public AdminBookController(BookService books) {
        this.books = books;
    }

    @GetMapping
    public List<AdminBookDto> list(@RequestParam(required = false) ContentStatus status,
                                   @RequestParam(required = false) String q) {
        return books.adminList(status, q);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public AdminBookDto create(@Valid @RequestBody BookUpsert req) {
        return books.create(req);
    }

    @GetMapping("/{id}")
    public AdminBookDto get(@PathVariable Long id) {
        return books.adminGet(id);
    }

    @PutMapping("/{id}")
    public AdminBookDto update(@PathVariable Long id, @Valid @RequestBody BookUpsert req) {
        return books.update(id, req);
    }

    @PostMapping("/{id}/{action:publish|archive|draft}")
    public AdminBookDto status(@PathVariable Long id, @PathVariable String action) {
        ContentStatus s = switch (action) {
            case "publish" -> ContentStatus.PUBLISHED;
            case "archive" -> ContentStatus.ARCHIVED;
            case "draft" -> ContentStatus.DRAFT;
            default -> throw ApiException.notFound("Action");
        };
        return books.setStatus(id, s);
    }
}
