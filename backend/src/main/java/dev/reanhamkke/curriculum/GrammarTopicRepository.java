package dev.reanhamkke.curriculum;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface GrammarTopicRepository extends JpaRepository<GrammarTopic, Long> {
    Optional<GrammarTopic> findByLanguageIdAndTitle(Long languageId, String title);
}
