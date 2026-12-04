package dev.reanhamkke.practice;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class AnswerScorerTest {

    private static long ids = 1;

    private static Exercise exercise(QuestionType type, ExerciseOption... options) {
        Exercise e = new Exercise();
        e.setType(type);
        e.setPrompt("prompt");
        e.setTopic("topic");
        e.setExplanation("because");
        for (ExerciseOption o : options) {
            o.setIdForTesting(ids++);
            e.addOption(o);
        }
        return e;
    }

    private static ExerciseOption opt(String text, boolean correct) {
        return new ExerciseOption(text, correct, null, null, null);
    }

    private static Long id(Exercise e, int i) {
        return e.getOptions().get(i).getId();
    }

    @Test
    void multipleChoiceRequiresExactlyTheCorrectOption() {
        Exercise e = exercise(QuestionType.MULTIPLE_CHOICE, opt("은", true), opt("는", false), opt("이", false));
        assertThat(AnswerScorer.score(e, new AnswerPayload(List.of(id(e, 0)), null, null, null)).correct()).isTrue();
        AnswerScorer.Scored wrong = AnswerScorer.score(e, new AnswerPayload(List.of(id(e, 1)), null, null, null));
        assertThat(wrong.correct()).isFalse();
        assertThat(wrong.yourAnswer()).isEqualTo("는");
        assertThat(wrong.correctAnswer()).isEqualTo("은");
        // selecting several options is never a correct single choice
        assertThat(AnswerScorer.score(e, new AnswerPayload(List.of(id(e, 0), id(e, 1)), null, null, null)).correct()).isFalse();
        assertThat(AnswerScorer.score(e, null).yourAnswer()).isEqualTo(AnswerScorer.NO_ANSWER);
    }

    @Test
    void multipleSelectRequiresTheExactSet() {
        Exercise e = exercise(QuestionType.MULTIPLE_SELECT, opt("a", true), opt("b", true), opt("c", false));
        assertThat(AnswerScorer.score(e, new AnswerPayload(List.of(id(e, 1), id(e, 0)), null, null, null)).correct()).isTrue();
        assertThat(AnswerScorer.score(e, new AnswerPayload(List.of(id(e, 0)), null, null, null)).correct()).isFalse();
        assertThat(AnswerScorer.score(e, new AnswerPayload(List.of(id(e, 0), id(e, 1), id(e, 2)), null, null, null)).correct()).isFalse();
    }

    @Test
    void fillInBlankNormalisesWhitespaceCaseAndTrailingPunctuation() {
        Exercise e = exercise(QuestionType.FILL_IN_BLANK);
        e.setAcceptedAnswers(List.of("볼 거예요", "Will see"));
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, "  볼   거예요. ", null, null)).correct()).isTrue();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, "will SEE", null, null)).correct()).isTrue();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, "봐요", null, null)).correct()).isFalse();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, "", null, null)).correct()).isFalse();
    }

    @Test
    void writingMatchesAcceptedAnswersAndSaysSo() {
        Exercise e = exercise(QuestionType.WRITING);
        e.setAcceptedAnswers(List.of("저는 학생이에요"));
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, "저는 학생이에요.", null, null)).correct()).isTrue();
        assertThat(AnswerScorer.explanationFor(e)).contains("accepted answers");
    }

    @Test
    void sentenceOrderingComparesWithOrderPosition() {
        Exercise e = exercise(QuestionType.SENTENCE_ORDERING,
                new ExerciseOption("먹어요.", false, null, null, 3),
                new ExerciseOption("저는", false, null, null, 1),
                new ExerciseOption("밥을", false, null, null, 2));
        AnswerScorer.Scored ok = AnswerScorer.score(e, new AnswerPayload(null, null, List.of(id(e, 1), id(e, 2), id(e, 0)), null));
        assertThat(ok.correct()).isTrue();
        assertThat(ok.correctAnswer()).isEqualTo("저는 밥을 먹어요.");
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, null, List.of(id(e, 0), id(e, 1), id(e, 2)), null)).correct()).isFalse();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, null, List.of(id(e, 1), id(e, 2)), null)).correct()).isFalse();
    }

    @Test
    void matchingRequiresEveryLeftPairedWithItsKey() {
        Exercise e = exercise(QuestionType.MATCHING,
                new ExerciseOption("안녕하세요", false, ExerciseOption.Side.LEFT, "k1", null),
                new ExerciseOption("네", false, ExerciseOption.Side.LEFT, "k2", null),
                new ExerciseOption("Hello", false, ExerciseOption.Side.RIGHT, "k1", null),
                new ExerciseOption("Yes", false, ExerciseOption.Side.RIGHT, "k2", null));
        var good = List.of(new AnswerPayload.Pair(id(e, 0), id(e, 2)), new AnswerPayload.Pair(id(e, 1), id(e, 3)));
        var swapped = List.of(new AnswerPayload.Pair(id(e, 0), id(e, 3)), new AnswerPayload.Pair(id(e, 1), id(e, 2)));
        var partial = List.of(new AnswerPayload.Pair(id(e, 0), id(e, 2)));
        var reused = List.of(new AnswerPayload.Pair(id(e, 0), id(e, 2)), new AnswerPayload.Pair(id(e, 1), id(e, 2)));
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, null, null, good)).correct()).isTrue();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, null, null, swapped)).correct()).isFalse();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, null, null, partial)).correct()).isFalse();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, null, null, reused)).correct()).isFalse();
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, null, null, good)).correctAnswer())
                .isEqualTo("안녕하세요 → Hello; 네 → Yes");
    }

    @Test
    void readingAndListeningScoreLikeMultipleChoice() {
        Exercise reading = exercise(QuestionType.READING, opt("A student", true), opt("A teacher", false));
        reading.setPassage("저는 학생이에요.");
        assertThat(AnswerScorer.score(reading, new AnswerPayload(List.of(id(reading, 0)), null, null, null)).correct()).isTrue();
        Exercise listening = exercise(QuestionType.LISTENING, opt("물", false), opt("불", true));
        assertThat(AnswerScorer.score(listening, new AnswerPayload(List.of(id(listening, 0)), null, null, null)).correct()).isFalse();
    }

    @Test
    void readingWithoutOptionsFallsBackToAcceptedAnswers() {
        Exercise e = exercise(QuestionType.READING);
        e.setAcceptedAnswers(List.of("학생"));
        assertThat(AnswerScorer.score(e, new AnswerPayload(null, "학생", null, null)).correct()).isTrue();
    }
}
