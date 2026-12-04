package dev.reanhamkke.ai;

import org.springframework.data.jpa.repository.JpaRepository;

public interface AiSettingsRepository extends JpaRepository<AiSettings, Short> {
    default AiSettings get() { return findById((short) 1).orElseThrow(); }
}
