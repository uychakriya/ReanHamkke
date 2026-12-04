package dev.reanhamkke.language;

import java.util.List;

public record LanguageDto(Long id, String code, String name, String nativeName, List<LevelDto> levels) {
    public record LevelDto(String code, String name, int orderIndex) {}
}
