package dev.reanhamkke.vocabulary;

import dev.reanhamkke.common.ContentStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface VocabularyRepository extends JpaRepository<Vocabulary, Long> {
    /** q and statuses filters; pass q = "" to disable text search, lessonId = -1 to disable lesson filter. */
    @Query("""
            select v from Vocabulary v
            where (:status is null or v.status = :status)
              and (:q = '' or lower(v.term) like concat('%', :q, '%') or lower(v.meaning) like concat('%', :q, '%')
                   or lower(v.romanization) like concat('%', :q, '%'))
              and (:lessonId = -1 or exists (select 1 from Lesson l join l.vocabularyIds vid
                                             where l.id = :lessonId and vid = v.id))
            order by v.topic asc nulls last, v.id asc
            """)
    Page<Vocabulary> search(@Param("status") ContentStatus status, @Param("q") String q,
                            @Param("lessonId") long lessonId, Pageable pageable);

    Optional<Vocabulary> findByLanguageIdAndTermAndMeaning(Long languageId, String term, String meaning);
}
