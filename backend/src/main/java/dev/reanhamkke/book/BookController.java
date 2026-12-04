package dev.reanhamkke.book;

import dev.reanhamkke.book.BookDtos.BookDto;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Learner library: PUBLISHED books only. */
@RestController
@RequestMapping("/api/v1/books")
public class BookController {
    private final BookService books;

    public BookController(BookService books) {
        this.books = books;
    }

    @GetMapping
    public List<BookDto> list(@RequestParam(defaultValue = "ko") String language) {
        return books.published(language);
    }

    @GetMapping("/{id}")
    public BookDto get(@PathVariable Long id) {
        return books.publishedBook(id);
    }
}
