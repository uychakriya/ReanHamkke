package dev.reanhamkke.vocabulary;

import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.PageResponse;
import dev.reanhamkke.common.TimeService;
import dev.reanhamkke.media.MediaService;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class VocabularyService {
    private final VocabularyRepository vocab;
    private final VocabularyReviewRepository reviews;
    private final ReviewScheduler scheduler;
    private final MediaService media;
    private final TimeService time;
    private final JdbcTemplate jdbc;

    public VocabularyService(VocabularyRepository vocab, VocabularyReviewRepository reviews, ReviewScheduler scheduler,
                             MediaService media, TimeService time, JdbcTemplate jdbc) {
        this.vocab = vocab;
        this.reviews = reviews;
        this.scheduler = scheduler;
        this.media = media;
        this.time = time;
        this.jdbc = jdbc;
    }

    public VocabularyDto toDto(Vocabulary v, boolean saved) {
        return new VocabularyDto(v.getId(), v.getTerm(), v.getRomanization(), v.getMeaning(), v.getPartOfSpeech(),
                v.getExampleSentence(), v.getExampleTranslation(), media.urlFor(v.getAudioMediaId()),
                media.urlFor(v.getImageMediaId()), v.getTopic(), saved);
    }

    /** Published words in the given order, with the user's saved flag. */
    @Transactional(readOnly = true)
    public List<VocabularyDto> toDtos(Long userId, List<Long> ids) {
        if (ids.isEmpty()) return List.of();
        Map<Long, Vocabulary> byId = vocab.findAllById(ids).stream()
                .filter(v -> v.getStatus() == ContentStatus.PUBLISHED)
                .collect(Collectors.toMap(Vocabulary::getId, Function.identity()));
        Set<Long> saved = savedIds(userId, ids);
        return ids.stream().filter(byId::containsKey).distinct().map(id -> toDto(byId.get(id), saved.contains(id))).toList();
    }

    private Set<Long> savedIds(Long userId, Collection<Long> ids) {
        if (ids.isEmpty()) return Set.of();
        return reviews.findByUserIdAndVocabularyIdIn(userId, ids).stream().map(VocabularyReview::getVocabularyId)
                .collect(Collectors.toSet());
    }

    @Transactional(readOnly = true)
    public PageResponse<VocabularyDto> search(Long userId, String q, Long lessonId, int page, int size) {
        Page<Vocabulary> p = vocab.search(ContentStatus.PUBLISHED, q == null ? "" : q.trim().toLowerCase(Locale.ROOT),
                lessonId == null ? -1 : lessonId, PageRequest.of(page, size));
        Set<Long> saved = savedIds(userId, p.getContent().stream().map(Vocabulary::getId).toList());
        return PageResponse.of(p, v -> toDto(v, saved.contains(v.getId())));
    }

    private Vocabulary requirePublished(Long wordId) {
        return vocab.findById(wordId).filter(v -> v.getStatus() == ContentStatus.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Word"));
    }

    private SavedWordDto toSaved(VocabularyReview r, Vocabulary v) {
        return new SavedWordDto(toDto(v, true), r.getRepetitions(), r.getIntervalDays(), r.getEaseFactor(),
                r.getNextReviewAt(), r.getLastReviewedAt(), r.getLastRating());
    }

    @Transactional
    public SavedWordDto save(Long userId, Long wordId) {
        Vocabulary v = requirePublished(wordId);
        VocabularyReview r = reviews.findByUserIdAndVocabularyId(userId, wordId)
                .orElseGet(() -> reviews.save(new VocabularyReview(userId, wordId, time.now())));
        return toSaved(r, v);
    }

    @Transactional
    public void unsave(Long userId, Long wordId) {
        reviews.findByUserIdAndVocabularyId(userId, wordId).ifPresent(reviews::delete);
    }

    private List<SavedWordDto> toSavedList(List<VocabularyReview> list) {
        Map<Long, Vocabulary> words = vocab.findAllById(list.stream().map(VocabularyReview::getVocabularyId).toList())
                .stream().collect(Collectors.toMap(Vocabulary::getId, Function.identity()));
        return list.stream().filter(r -> words.containsKey(r.getVocabularyId())
                        && words.get(r.getVocabularyId()).getStatus() == ContentStatus.PUBLISHED)
                .map(r -> toSaved(r, words.get(r.getVocabularyId()))).toList();
    }

    @Transactional(readOnly = true)
    public List<SavedWordDto> mySaved(Long userId) {
        return toSavedList(reviews.findByUserIdOrderByCreatedAtDescIdDesc(userId));
    }

    public record UpcomingDto(LocalDate date, long count) {}
    public record ReviewQueueDto(List<SavedWordDto> due, long dueCount, long reviewedToday, long totalSaved,
                                 List<UpcomingDto> upcoming) {}

    @Transactional(readOnly = true)
    public ReviewQueueDto queue(Long userId) {
        Instant now = time.now();
        List<SavedWordDto> due = toSavedList(
                reviews.findByUserIdAndNextReviewAtLessThanEqualOrderByNextReviewAtAsc(userId, now));
        LocalDate today = time.today();
        Long reviewedToday = jdbc.queryForObject(
                "SELECT count(*) FROM vocabulary_review_log WHERE user_id = ? AND reviewed_at >= ?",
                Long.class, userId, java.sql.Timestamp.from(time.startOfDay(today)));
        List<VocabularyReview> all = reviews.findByUserIdOrderByCreatedAtDescIdDesc(userId);
        List<UpcomingDto> upcoming = new ArrayList<>();
        for (int i = 1; i <= 7; i++) {
            LocalDate d = today.plusDays(i);
            long c = all.stream().filter(r -> time.toDate(r.getNextReviewAt()).equals(d)).count();
            upcoming.add(new UpcomingDto(d, c));
        }
        return new ReviewQueueDto(due, due.size(), reviewedToday == null ? 0 : reviewedToday, all.size(), upcoming);
    }

    @Transactional
    public SavedWordDto review(Long userId, Long wordId, ReviewScheduler.Rating rating) {
        Vocabulary v = requirePublished(wordId);
        Instant now = time.now();
        VocabularyReview r = reviews.findByUserIdAndVocabularyId(userId, wordId)
                .orElseGet(() -> reviews.save(new VocabularyReview(userId, wordId, now)));
        ReviewScheduler.State next = scheduler.schedule(r.state(), rating);
        r.apply(next, now.plus(Duration.ofDays(next.intervalDays())), now, rating.name());
        jdbc.update("INSERT INTO vocabulary_review_log (user_id, vocabulary_id, rating, reviewed_at) VALUES (?,?,?,?)",
                userId, wordId, rating.name(), java.sql.Timestamp.from(now));
        return toSaved(r, v);
    }
}
