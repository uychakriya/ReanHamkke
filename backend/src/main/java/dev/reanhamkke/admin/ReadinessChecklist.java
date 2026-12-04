package dev.reanhamkke.admin;

import dev.reanhamkke.common.Skill;
import dev.reanhamkke.curriculum.Lesson;
import dev.reanhamkke.curriculum.LessonSection;

import java.util.List;
import java.util.Map;

/** "Ready to publish?" checklist for a lesson. Pure, so it is unit-tested directly. */
public final class ReadinessChecklist {
    private ReadinessChecklist() {}

    public record Item(String key, String label, boolean ok, boolean required) {}

    public static List<Item> evaluate(Lesson lesson, long practiceCount, boolean hasAudioMedia) {
        boolean titleSummary = notBlank(lesson.getTitle()) && notBlank(lesson.getSummary());
        boolean pattern = lesson.getSections().stream().anyMatch(s -> s.getType() == LessonSection.Type.GRAMMAR_PATTERN
                && notBlank(str(s.getData().get("pattern"))));
        long examples = lesson.getSections().stream().filter(s -> s.getType() == LessonSection.Type.EXAMPLES)
                .flatMap(s -> list(s.getData().get("examples")).stream())
                .filter(e -> e instanceof Map<?, ?> m && notBlank(str(m.get("korean"))) && notBlank(str(m.get("translation"))))
                .count();
        boolean audio = hasAudioMedia || lesson.getSections().stream()
                .anyMatch(s -> s.getType() == LessonSection.Type.AUDIO && s.getMediaId() != null);
        return List.of(
                new Item("TITLE_SUMMARY", "Title and summary written", titleSummary, true),
                new Item("GRAMMAR_PATTERN", "Grammar pattern added", pattern, lesson.getSkill() == Skill.GRAMMAR),
                new Item("EXAMPLES_3", "At least 3 examples with translations", examples >= 3, true),
                new Item("PRACTICE", "At least 1 practice exercise", practiceCount >= 1, true),
                new Item("AUDIO", "Audio pronunciation added", audio, false));
    }

    public static boolean ready(List<Item> items) {
        return items.stream().allMatch(i -> i.ok() || !i.required());
    }

    private static boolean notBlank(String s) { return s != null && !s.isBlank(); }
    private static String str(Object o) { return o == null ? null : String.valueOf(o); }
    private static List<?> list(Object o) { return o instanceof List<?> l ? l : List.of(); }
}
