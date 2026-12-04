package dev.reanhamkke.practice;

import dev.reanhamkke.common.Texts;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Server-side scoring for every question type. Pure: no I/O, so it is unit-tested directly.
 * <ul>
 *   <li>MULTIPLE_CHOICE / LISTENING / READING / MULTIPLE_SELECT: selected option set must equal the correct set.
 *       READING/LISTENING without options fall back to text matching against accepted answers.</li>
 *   <li>FILL_IN_BLANK / WRITING: normalised text must equal one of the accepted answers.</li>
 *   <li>SENTENCE_ORDERING: submitted option order must equal the order given by orderPosition.</li>
 *   <li>MATCHING: every LEFT option must be paired with the RIGHT option that shares its matchKey.</li>
 * </ul>
 */
public final class AnswerScorer {
    public static final String NO_ANSWER = "(no answer)";
    public static final String WRITING_NOTE =
            " (Writing answers are scored by matching your text against the accepted answers provided by the teacher.)";

    private AnswerScorer() {}

    public record Scored(boolean correct, String yourAnswer, String correctAnswer) {}

    public static Scored score(Exercise e, AnswerPayload a) {
        if (a == null) a = AnswerPayload.empty();
        return switch (e.getType()) {
            case MULTIPLE_CHOICE, MULTIPLE_SELECT -> scoreSelection(e, a);
            case LISTENING, READING -> e.getOptions().isEmpty() ? scoreText(e, a) : scoreSelection(e, a);
            case FILL_IN_BLANK, WRITING -> scoreText(e, a);
            case SENTENCE_ORDERING -> scoreOrdering(e, a);
            case MATCHING -> scoreMatching(e, a);
        };
    }

    public static String explanationFor(Exercise e) {
        String base = e.getExplanation() == null ? "" : e.getExplanation();
        return e.getType() == QuestionType.WRITING ? (base + WRITING_NOTE).trim() : base;
    }

    private static Map<Long, ExerciseOption> byId(Exercise e) {
        Map<Long, ExerciseOption> m = new LinkedHashMap<>();
        e.getOptions().forEach(o -> m.put(o.getId(), o));
        return m;
    }

    private static Scored scoreSelection(Exercise e, AnswerPayload a) {
        Map<Long, ExerciseOption> opts = byId(e);
        Set<Long> correct = e.getOptions().stream().filter(ExerciseOption::isCorrect).map(ExerciseOption::getId)
                .collect(Collectors.toCollection(LinkedHashSet::new));
        List<Long> selected = a.selectedOptionIds() == null ? List.of() : a.selectedOptionIds();
        Set<Long> selectedSet = new LinkedHashSet<>(selected);
        boolean ok = !correct.isEmpty() && selectedSet.equals(correct)
                && (e.getType() == QuestionType.MULTIPLE_SELECT || selected.size() == 1);
        String yours = selectedSet.isEmpty() ? NO_ANSWER : selectedSet.stream()
                .map(id -> opts.containsKey(id) ? opts.get(id).getText() : "?").collect(Collectors.joining(", "));
        String right = correct.stream().map(id -> opts.get(id).getText()).collect(Collectors.joining(", "));
        return new Scored(ok, yours, right);
    }

    private static Scored scoreText(Exercise e, AnswerPayload a) {
        String given = a.text();
        String norm = Texts.normalizeAnswer(given);
        boolean ok = !norm.isEmpty() && e.getAcceptedAnswers().stream().map(Texts::normalizeAnswer).anyMatch(norm::equals);
        String right = e.getAcceptedAnswers().isEmpty() ? "" : e.getAcceptedAnswers().get(0);
        return new Scored(ok, Texts.isBlank(given) ? NO_ANSWER : given.trim(), right);
    }

    private static Scored scoreOrdering(Exercise e, AnswerPayload a) {
        Map<Long, ExerciseOption> opts = byId(e);
        List<ExerciseOption> expected = e.getOptions().stream()
                .sorted(Comparator.comparing(o -> o.getOrderPosition() == null ? Integer.MAX_VALUE : o.getOrderPosition()))
                .toList();
        List<Long> expectedIds = expected.stream().map(ExerciseOption::getId).toList();
        List<Long> given = a.orderedOptionIds() == null ? List.of() : a.orderedOptionIds();
        boolean ok = !expectedIds.isEmpty() && given.equals(expectedIds);
        String yours = given.isEmpty() ? NO_ANSWER : given.stream()
                .map(id -> opts.containsKey(id) ? opts.get(id).getText() : "?").collect(Collectors.joining(" "));
        String right = expected.stream().map(ExerciseOption::getText).collect(Collectors.joining(" "));
        return new Scored(ok, yours, right);
    }

    private static Scored scoreMatching(Exercise e, AnswerPayload a) {
        Map<Long, ExerciseOption> opts = byId(e);
        List<ExerciseOption> lefts = e.getOptions().stream().filter(o -> o.getSide() == ExerciseOption.Side.LEFT).toList();
        List<ExerciseOption> rights = e.getOptions().stream().filter(o -> o.getSide() == ExerciseOption.Side.RIGHT).toList();
        Map<Long, Long> given = new LinkedHashMap<>();
        if (a.pairs() != null) {
            for (AnswerPayload.Pair p : a.pairs()) {
                if (p != null && p.leftId() != null && p.rightId() != null) given.put(p.leftId(), p.rightId());
            }
        }
        boolean ok = !lefts.isEmpty() && given.size() == lefts.size();
        Set<Long> usedRights = new HashSet<>();
        for (ExerciseOption left : lefts) {
            Long rightId = given.get(left.getId());
            ExerciseOption right = rightId == null ? null : opts.get(rightId);
            if (right == null || right.getSide() != ExerciseOption.Side.RIGHT || !usedRights.add(rightId)
                    || !Objects.equals(left.getMatchKey(), right.getMatchKey())) {
                ok = false;
            }
        }
        String yours = given.isEmpty() ? NO_ANSWER : given.entrySet().stream()
                .map(en -> text(opts, en.getKey()) + " → " + text(opts, en.getValue()))
                .collect(Collectors.joining("; "));
        String right = lefts.stream().map(l -> l.getText() + " → " + rights.stream()
                        .filter(r -> Objects.equals(r.getMatchKey(), l.getMatchKey())).map(ExerciseOption::getText)
                        .findFirst().orElse("?"))
                .collect(Collectors.joining("; "));
        return new Scored(ok, yours, right);
    }

    private static String text(Map<Long, ExerciseOption> opts, Long id) {
        ExerciseOption o = opts.get(id);
        return o == null ? "?" : o.getText();
    }
}
