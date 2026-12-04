package dev.reanhamkke.vocabulary;

public record VocabularyDto(Long id, String term, String romanization, String meaning, String partOfSpeech,
                            String exampleSentence, String exampleTranslation, String audioUrl, String imageUrl,
                            String topic, boolean saved) {}
