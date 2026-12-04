package dev.reanhamkke.seed;

import dev.reanhamkke.practice.AnswerPayload;
import dev.reanhamkke.practice.Exercise;
import dev.reanhamkke.practice.ExerciseOption;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/** Builds a correct or deliberately wrong answer for a question from its answer key (demo data + tests). */
public final class DemoAnswers {
    private DemoAnswers() {}

    public static AnswerPayload answer(Exercise e, boolean correct) {
        List<ExerciseOption> opts = e.getOptions();
        return switch (e.getType()) {
            case MULTIPLE_CHOICE, MULTIPLE_SELECT, LISTENING, READING -> {
                if (opts.isEmpty()) yield text(e, correct);
                List<Long> ids = correct
                        ? opts.stream().filter(ExerciseOption::isCorrect).map(ExerciseOption::getId).toList()
                        : List.of(opts.stream().filter(o -> !o.isCorrect()).findFirst().orElseThrow().getId());
                yield new AnswerPayload(ids, null, null, null);
            }
            case FILL_IN_BLANK, WRITING -> text(e, correct);
            case SENTENCE_ORDERING -> {
                List<Long> ids = new ArrayList<>(opts.stream()
                        .sorted(Comparator.comparing(ExerciseOption::getOrderPosition)).map(ExerciseOption::getId).toList());
                if (!correct) java.util.Collections.reverse(ids);
                yield new AnswerPayload(null, null, ids, null);
            }
            case MATCHING -> {
                List<ExerciseOption> left = opts.stream().filter(o -> o.getSide() == ExerciseOption.Side.LEFT).toList();
                List<ExerciseOption> right = opts.stream().filter(o -> o.getSide() == ExerciseOption.Side.RIGHT).toList();
                List<AnswerPayload.Pair> pairs = new ArrayList<>();
                for (int i = 0; i < left.size(); i++) {
                    ExerciseOption l = left.get(i);
                    ExerciseOption r = correct
                            ? right.stream().filter(x -> x.getMatchKey().equals(l.getMatchKey())).findFirst().orElseThrow()
                            : right.get((i + 1) % right.size());
                    pairs.add(new AnswerPayload.Pair(l.getId(), r.getId()));
                }
                yield new AnswerPayload(null, null, null, pairs);
            }
        };
    }

    private static AnswerPayload text(Exercise e, boolean correct) {
        return new AnswerPayload(null, correct ? e.getAcceptedAnswers().get(0) : "모르겠어요", null, null);
    }
}
