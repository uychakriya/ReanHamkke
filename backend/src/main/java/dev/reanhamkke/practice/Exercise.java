package dev.reanhamkke.practice;

import dev.reanhamkke.common.BaseEntity;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.Skill;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.util.ArrayList;
import java.util.List;

/** A question. lessonId != null: lesson practice question; quiz membership via quiz_questions. */
@Entity
@Table(name = "exercises")
public class Exercise extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "lesson_id")
    private Long lessonId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private QuestionType type;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Skill skill = Skill.GRAMMAR;
    @Column(nullable = false)
    private String prompt;
    private String instructions;
    private String passage;
    @Column(name = "media_id")
    private Long mediaId;
    @Column(nullable = false)
    private String topic;
    @Column(nullable = false)
    private String explanation = "";
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "accepted_answers", nullable = false, columnDefinition = "jsonb")
    private List<String> acceptedAnswers = new ArrayList<>();
    @Column(name = "order_index", nullable = false)
    private int orderIndex;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ContentStatus status = ContentStatus.PUBLISHED;

    @OneToMany(mappedBy = "exercise", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("orderIndex ASC")
    private List<ExerciseOption> options = new ArrayList<>();

    public Long getId() { return id; }
    public Long getLessonId() { return lessonId; }
    public void setLessonId(Long lessonId) { this.lessonId = lessonId; }
    public QuestionType getType() { return type; }
    public void setType(QuestionType type) { this.type = type; }
    public Skill getSkill() { return skill; }
    public void setSkill(Skill skill) { this.skill = skill; }
    public String getPrompt() { return prompt; }
    public void setPrompt(String prompt) { this.prompt = prompt; }
    public String getInstructions() { return instructions; }
    public void setInstructions(String instructions) { this.instructions = instructions; }
    public String getPassage() { return passage; }
    public void setPassage(String passage) { this.passage = passage; }
    public Long getMediaId() { return mediaId; }
    public void setMediaId(Long mediaId) { this.mediaId = mediaId; }
    public String getTopic() { return topic; }
    public void setTopic(String topic) { this.topic = topic; }
    public String getExplanation() { return explanation; }
    public void setExplanation(String explanation) { this.explanation = explanation == null ? "" : explanation; }
    public List<String> getAcceptedAnswers() { return acceptedAnswers; }
    public void setAcceptedAnswers(List<String> a) { this.acceptedAnswers = a == null ? new ArrayList<>() : new ArrayList<>(a); }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
    public ContentStatus getStatus() { return status; }
    public void setStatus(ContentStatus status) { this.status = status; }
    public List<ExerciseOption> getOptions() { return options; }

    public ExerciseOption addOption(ExerciseOption o) {
        o.setExercise(this);
        o.setOrderIndex(options.size());
        options.add(o);
        return o;
    }
}
