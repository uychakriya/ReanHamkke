package dev.reanhamkke.language;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningLevelRepository extends JpaRepository<LearningLevel, Long> {
    List<LearningLevel> findByLanguageIdOrderByOrderIndexAsc(Long languageId);
    List<LearningLevel> findAllByOrderByLanguageIdAscOrderIndexAsc();
    Optional<LearningLevel> findByLanguageIdAndCode(Long languageId, String code);
    Optional<LearningLevel> findFirstByLanguageIdOrderByOrderIndexAsc(Long languageId);
}
