package dev.reanhamkke.ai;

import dev.reanhamkke.curriculum.GrammarTopic;
import dev.reanhamkke.curriculum.LessonSection;
import dev.reanhamkke.vocabulary.VocabularyDto;

import java.util.*;

/** Flattens curated lesson content into plain-text retrieval documents for the AI service. */
public final class LessonDocuments {
    private LessonDocuments() {}

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> list(Map<String, Object> data, String key) {
        Object v = data == null ? null : data.get(key);
        if (!(v instanceof List<?> l)) return List.of();
        List<Map<String, Object>> out = new ArrayList<>();
        for (Object o : l) if (o instanceof Map<?, ?> m) out.add((Map<String, Object>) m);
        return out;
    }

    private static String s(Map<String, Object> m, String key) {
        Object v = m == null ? null : m.get(key);
        return v == null ? "" : String.valueOf(v);
    }

    public static String sectionText(LessonSection sec) {
        StringBuilder sb = new StringBuilder();
        Map<String, Object> d = sec.getData();
        if (sec.getBody() != null && !sec.getBody().isBlank()) sb.append(sec.getBody().trim()).append('\n');
        switch (sec.getType()) {
            case GRAMMAR_PATTERN -> {
                if (!s(d, "pattern").isEmpty()) sb.append("Pattern: ").append(s(d, "pattern")).append('\n');
                list(d, "rules").forEach(r -> sb.append("- ").append(s(r, "label")).append(": ").append(s(r, "example")).append('\n'));
            }
            case TEXT -> list(d, "usageRules").forEach(r ->
                    sb.append("- ").append(s(r, "label")).append(": ").append(s(r, "text")).append('\n'));
            case EXAMPLES -> list(d, "examples").forEach(e -> {
                sb.append("- ").append(s(e, "korean"));
                if (!s(e, "romanization").isEmpty()) sb.append(" (").append(s(e, "romanization")).append(')');
                sb.append(" — ").append(s(e, "translation"));
                if (!s(e, "note").isEmpty()) sb.append(" [").append(s(e, "note")).append(']');
                sb.append('\n');
            });
            case COMMON_MISTAKES -> list(d, "mistakes").forEach(m -> sb.append("- Incorrect: ").append(s(m, "incorrect"))
                    .append(" → Correct: ").append(s(m, "correct")).append(". ").append(s(m, "explanation")).append('\n'));
            case LINKS -> list(d, "links").forEach(l -> {
                sb.append("- Related: ").append(s(l, "label"));
                if (!s(l, "note").isEmpty()) sb.append(" — ").append(s(l, "note"));
                sb.append('\n');
            });
            case READING -> {
                if (!s(d, "passage").isEmpty()) sb.append("Passage: ").append(s(d, "passage")).append('\n');
                if (!s(d, "translation").isEmpty()) sb.append("Translation: ").append(s(d, "translation")).append('\n');
            }
            default -> { }
        }
        return sb.toString().trim();
    }

    public static String vocabularyText(VocabularyDto v) {
        StringBuilder sb = new StringBuilder();
        sb.append(v.term());
        if (v.romanization() != null && !v.romanization().isBlank()) sb.append(" (").append(v.romanization()).append(')');
        sb.append(" — ").append(v.meaning());
        if (v.partOfSpeech() != null) sb.append(" [").append(v.partOfSpeech()).append(']');
        if (v.exampleSentence() != null) {
            sb.append("\nExample: ").append(v.exampleSentence());
            if (v.exampleTranslation() != null) sb.append(" — ").append(v.exampleTranslation());
        }
        return sb.toString();
    }

    public static String grammarText(GrammarTopic g) {
        return (g.getPattern().isBlank() ? "" : "Pattern: " + g.getPattern() + "\n") + g.getSummary();
    }

    /** Stable reordering: documents mentioning the selected text come first; capped at {@code max}. */
    public static List<AiDtos.UpstreamDocument> prioritise(List<AiDtos.UpstreamDocument> docs, String selectedText, int max) {
        List<AiDtos.UpstreamDocument> out = new ArrayList<>(docs);
        if (selectedText != null && !selectedText.isBlank()) {
            String needle = selectedText.trim();
            out.sort(Comparator.comparingInt(d -> d.text().contains(needle) || d.title().contains(needle) ? 0 : 1));
        }
        return out.size() > max ? out.subList(0, max) : out;
    }
}
