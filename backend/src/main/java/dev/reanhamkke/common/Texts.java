package dev.reanhamkke.common;

import java.text.Normalizer;
import java.util.Locale;

public final class Texts {
    private Texts() {}

    /** Normalises free-text answers: NFC, trim, collapse whitespace, lower-case, strip trailing punctuation. */
    public static String normalizeAnswer(String s) {
        if (s == null) return "";
        String n = Normalizer.normalize(s, Normalizer.Form.NFC).trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
        n = n.replaceAll("[.!?。,，~]+$", "").trim();
        return n;
    }

    public static boolean isBlank(String s) { return s == null || s.isBlank(); }
}
