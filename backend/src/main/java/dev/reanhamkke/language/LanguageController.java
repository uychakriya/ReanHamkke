package dev.reanhamkke.language;

import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/v1/languages")
public class LanguageController {
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;

    public LanguageController(LanguageRepository languages, LearningLevelRepository levels) {
        this.languages = languages;
        this.levels = levels;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public List<LanguageDto> list() {
        return languages.findByActiveTrueOrderByOrderIndexAscIdAsc().stream()
                .map(l -> new LanguageDto(l.getId(), l.getCode(), l.getName(), l.getNativeName(),
                        levels.findByLanguageIdOrderByOrderIndexAsc(l.getId()).stream()
                                .map(v -> new LanguageDto.LevelDto(v.getCode(), v.getName(), v.getOrderIndex()))
                                .toList()))
                .toList();
    }
}
