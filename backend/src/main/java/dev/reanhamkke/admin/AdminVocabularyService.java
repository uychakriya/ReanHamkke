package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.PageResponse;
import dev.reanhamkke.curriculum.Lesson;
import dev.reanhamkke.curriculum.LessonRepository;
import dev.reanhamkke.language.LanguageRepository;
import dev.reanhamkke.media.MediaService;
import dev.reanhamkke.vocabulary.Vocabulary;
import dev.reanhamkke.vocabulary.VocabularyRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional
public class AdminVocabularyService {
    private final VocabularyRepository vocab;
    private final LessonRepository lessons;
    private final LanguageRepository languages;
    private final MediaService media;
    private final JdbcTemplate jdbc;

    public AdminVocabularyService(VocabularyRepository vocab, LessonRepository lessons, LanguageRepository languages,
                                  MediaService media, JdbcTemplate jdbc) {
        this.vocab = vocab;
        this.lessons = lessons;
        this.languages = languages;
        this.media = media;
        this.jdbc = jdbc;
    }

    private List<Long> lessonIds(Long vocabId) {
        return jdbc.queryForList("SELECT DISTINCT lesson_id FROM lesson_vocabulary WHERE vocabulary_id = ? ORDER BY lesson_id",
                Long.class, vocabId);
    }

    private AdminVocabularyDto toDto(Vocabulary v) {
        return new AdminVocabularyDto(v.getId(), v.getTerm(), v.getRomanization(), v.getMeaning(), v.getPartOfSpeech(),
                v.getExampleSentence(), v.getExampleTranslation(), media.urlFor(v.getAudioMediaId()),
                media.urlFor(v.getImageMediaId()), v.getTopic(), false, v.getLanguageId(), lessonIds(v.getId()),
                v.getAudioMediaId(), v.getImageMediaId(), v.getStatus());
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminVocabularyDto> list(String q, Long lessonId, ContentStatus status, int page, int size) {
        return PageResponse.of(vocab.search(status, q == null ? "" : q.trim().toLowerCase(Locale.ROOT),
                lessonId == null ? -1 : lessonId, PageRequest.of(page, size)), this::toDto);
    }

    @Transactional(readOnly = true)
    public AdminVocabularyDto get(Long id) {
        return toDto(require(id));
    }

    private Vocabulary require(Long id) {
        return vocab.findById(id).orElseThrow(() -> ApiException.notFound("Word"));
    }

    public AdminVocabularyDto create(VocabularyUpsert req) {
        Vocabulary v = new Vocabulary();
        apply(v, req);
        v = vocab.save(v);
        syncLessons(v.getId(), req.lessonIds());
        return toDto(v);
    }

    public AdminVocabularyDto update(Long id, VocabularyUpsert req) {
        Vocabulary v = require(id);
        apply(v, req);
        v.touch();
        vocab.flush();
        if (req.lessonIds() != null) syncLessons(id, req.lessonIds());
        return toDto(v);
    }

    public void delete(Long id) {
        Vocabulary v = require(id);
        syncLessons(id, List.of());
        vocab.delete(v);
    }

    private void apply(Vocabulary v, VocabularyUpsert req) {
        languages.findById(req.languageId()).orElseThrow(() -> ApiException.notFound("Language"));
        v.setLanguageId(req.languageId());
        v.setTerm(req.term().trim());
        v.setRomanization(req.romanization());
        v.setMeaning(req.meaning().trim());
        v.setPartOfSpeech(req.partOfSpeech());
        v.setExampleSentence(req.exampleSentence());
        v.setExampleTranslation(req.exampleTranslation());
        v.setAudioMediaId(req.audioMediaId());
        v.setImageMediaId(req.imageMediaId());
        v.setTopic(req.topic());
        v.setStatus(req.status() == null ? ContentStatus.PUBLISHED : req.status());
    }

    private void syncLessons(Long vocabId, List<Long> wanted) {
        Set<Long> target = new HashSet<>(wanted == null ? List.of() : wanted);
        Set<Long> current = new HashSet<>(lessonIds(vocabId));
        Set<Long> touched = new HashSet<>(target);
        touched.addAll(current);
        for (Lesson l : lessons.findAllById(touched)) {
            boolean has = l.getVocabularyIds().contains(vocabId);
            if (target.contains(l.getId()) && !has) l.getVocabularyIds().add(vocabId);
            if (!target.contains(l.getId()) && has) l.getVocabularyIds().removeIf(vocabId::equals);
        }
        if (target.size() != lessons.findAllById(target).size()) throw ApiException.notFound("Lesson");
        lessons.flush();
    }
}
