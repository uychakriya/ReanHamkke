package dev.reanhamkke.vocabulary;

import dev.reanhamkke.common.BaseEntity;
import dev.reanhamkke.common.ContentStatus;
import jakarta.persistence.*;

@Entity
@Table(name = "vocabulary")
public class Vocabulary extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "language_id", nullable = false)
    private Long languageId;
    @Column(nullable = false)
    private String term;
    @Column(nullable = false)
    private String romanization = "";
    @Column(nullable = false)
    private String meaning;
    @Column(name = "part_of_speech")
    private String partOfSpeech;
    @Column(name = "example_sentence")
    private String exampleSentence;
    @Column(name = "example_translation")
    private String exampleTranslation;
    @Column(name = "audio_media_id")
    private Long audioMediaId;
    @Column(name = "image_media_id")
    private Long imageMediaId;
    private String topic;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ContentStatus status = ContentStatus.PUBLISHED;

    public Long getId() { return id; }
    public Long getLanguageId() { return languageId; }
    public void setLanguageId(Long languageId) { this.languageId = languageId; }
    public String getTerm() { return term; }
    public void setTerm(String term) { this.term = term; }
    public String getRomanization() { return romanization; }
    public void setRomanization(String romanization) { this.romanization = romanization == null ? "" : romanization; }
    public String getMeaning() { return meaning; }
    public void setMeaning(String meaning) { this.meaning = meaning; }
    public String getPartOfSpeech() { return partOfSpeech; }
    public void setPartOfSpeech(String partOfSpeech) { this.partOfSpeech = partOfSpeech; }
    public String getExampleSentence() { return exampleSentence; }
    public void setExampleSentence(String exampleSentence) { this.exampleSentence = exampleSentence; }
    public String getExampleTranslation() { return exampleTranslation; }
    public void setExampleTranslation(String exampleTranslation) { this.exampleTranslation = exampleTranslation; }
    public Long getAudioMediaId() { return audioMediaId; }
    public void setAudioMediaId(Long audioMediaId) { this.audioMediaId = audioMediaId; }
    public Long getImageMediaId() { return imageMediaId; }
    public void setImageMediaId(Long imageMediaId) { this.imageMediaId = imageMediaId; }
    public String getTopic() { return topic; }
    public void setTopic(String topic) { this.topic = topic; }
    public ContentStatus getStatus() { return status; }
    public void setStatus(ContentStatus status) { this.status = status; }
}
