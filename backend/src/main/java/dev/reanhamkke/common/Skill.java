package dev.reanhamkke.common;

public enum Skill {
    GRAMMAR("Grammar 문법"),
    VOCABULARY("Vocabulary 어휘"),
    READING("Reading 읽기"),
    LISTENING("Listening 듣기"),
    SPEAKING("Speaking 말하기"),
    WRITING("Writing 쓰기"),
    PRONUNCIATION("Pronunciation 발음");

    private final String label;
    Skill(String label) { this.label = label; }
    public String label() { return label; }
}
