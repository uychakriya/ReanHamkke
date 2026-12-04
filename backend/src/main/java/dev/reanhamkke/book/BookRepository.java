package dev.reanhamkke.book;

import dev.reanhamkke.common.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface BookRepository extends JpaRepository<Book, Long> {
    List<Book> findByLanguageIdAndStatusOrderByOrderIndexAscTitleAsc(Long languageId, ContentStatus status);

    Optional<Book> findByIdAndStatus(Long id, ContentStatus status);

    @Query("""
            SELECT b FROM Book b
            WHERE (:status IS NULL OR b.status = :status)
              AND (:q = '' OR lower(b.title) LIKE concat('%', :q, '%')
                   OR lower(coalesce(b.subtitle, '')) LIKE concat('%', :q, '%')
                   OR lower(coalesce(b.author, '')) LIKE concat('%', :q, '%')
                   OR lower(coalesce(b.publisher, '')) LIKE concat('%', :q, '%'))
            ORDER BY b.languageId, b.orderIndex, b.title
            """)
    List<Book> search(@Param("status") ContentStatus status, @Param("q") String q);

    @Query("SELECT coalesce(max(b.orderIndex), -1) FROM Book b WHERE b.languageId = :languageId")
    int maxOrderIndex(@Param("languageId") Long languageId);
}
