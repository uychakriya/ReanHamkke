package dev.reanhamkke.curriculum;

import dev.reanhamkke.common.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningPathRepository extends JpaRepository<LearningPath, Long> {
    List<LearningPath> findByLanguageIdAndStatusOrderByOrderIndexAscIdAsc(Long languageId, ContentStatus status);
    List<LearningPath> findAllByOrderByLanguageIdAscOrderIndexAscIdAsc();
    List<LearningPath> findByLanguageIdOrderByOrderIndexAscIdAsc(Long languageId);
}
