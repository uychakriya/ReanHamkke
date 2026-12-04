package dev.reanhamkke.language;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface UserLanguageRepository extends JpaRepository<UserLanguage, Long> {
    List<UserLanguage> findByUserIdOrderByIdAsc(Long userId);
    Optional<UserLanguage> findByUserIdAndLanguageId(Long userId, Long languageId);
}
