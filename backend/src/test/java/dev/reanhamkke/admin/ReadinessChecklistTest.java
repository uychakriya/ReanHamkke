package dev.reanhamkke.admin;

import dev.reanhamkke.common.Skill;
import dev.reanhamkke.curriculum.Lesson;
import dev.reanhamkke.curriculum.LessonSection;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class ReadinessChecklistTest {

    private static LessonSection section(LessonSection.Type type, Map<String, Object> data) {
        LessonSection s = new LessonSection();
        s.setType(type);
        s.setTitle(type.name());
        s.setData(data);
        return s;
    }

    private static Map<String, Object> examples(int n) {
        List<Map<String, Object>> ex = new java.util.ArrayList<>();
        for (int i = 0; i < n; i++) ex.add(Map.of("korean", "저는 학생이에요.", "translation", "I am a student."));
        return Map.of("examples", ex);
    }

    private static Lesson complete() {
        Lesson l = new Lesson();
        l.setTitle("은/는");
        l.setSummary("Topic particle");
        l.setSkill(Skill.GRAMMAR);
        l.addSection(section(LessonSection.Type.GRAMMAR_PATTERN, Map.of("pattern", "Noun + 은 / 는")));
        l.addSection(section(LessonSection.Type.EXAMPLES, examples(3)));
        return l;
    }

    private static ReadinessChecklist.Item item(List<ReadinessChecklist.Item> items, String key) {
        return items.stream().filter(i -> i.key().equals(key)).findFirst().orElseThrow();
    }

    @Test
    void completeLessonIsReadyEvenWithoutOptionalAudio() {
        var items = ReadinessChecklist.evaluate(complete(), 1, false);
        assertThat(items).extracting(ReadinessChecklist.Item::key)
                .containsExactly("TITLE_SUMMARY", "GRAMMAR_PATTERN", "EXAMPLES_3", "PRACTICE", "AUDIO");
        assertThat(item(items, "AUDIO").ok()).isFalse();
        assertThat(item(items, "AUDIO").required()).isFalse();
        assertThat(ReadinessChecklist.ready(items)).isTrue();
    }

    @Test
    void missingPracticeOrExamplesBlocksPublishing() {
        assertThat(ReadinessChecklist.ready(ReadinessChecklist.evaluate(complete(), 0, false))).isFalse();
        Lesson twoExamples = complete();
        twoExamples.getSections().get(1).setData(examples(2));
        var items = ReadinessChecklist.evaluate(twoExamples, 1, true);
        assertThat(item(items, "EXAMPLES_3").ok()).isFalse();
        assertThat(item(items, "AUDIO").ok()).isTrue();
        assertThat(ReadinessChecklist.ready(items)).isFalse();
    }

    @Test
    void examplesWithoutTranslationsDoNotCount() {
        Lesson l = complete();
        l.getSections().get(1).setData(Map.of("examples", List.of(
                Map.of("korean", "a", "translation", "x"), Map.of("korean", "b", "translation", "y"),
                Map.of("korean", "c", "translation", ""))));
        assertThat(item(ReadinessChecklist.evaluate(l, 1, false), "EXAMPLES_3").ok()).isFalse();
    }

    @Test
    void grammarPatternOnlyRequiredForGrammarLessonsAndSummaryRequired() {
        Lesson speaking = complete();
        speaking.setSkill(Skill.SPEAKING);
        speaking.getSections().remove(0);
        var items = ReadinessChecklist.evaluate(speaking, 1, false);
        assertThat(item(items, "GRAMMAR_PATTERN").required()).isFalse();
        assertThat(ReadinessChecklist.ready(items)).isTrue();
        speaking.setSummary(" ");
        assertThat(ReadinessChecklist.ready(ReadinessChecklist.evaluate(speaking, 1, false))).isFalse();
    }
}
