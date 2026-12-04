package dev.reanhamkke.curriculum;

import dev.reanhamkke.common.BaseEntity;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.Skill;
import jakarta.persistence.*;

import java.util.*;

@Entity
@Table(name = "lessons")
public class Lesson extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "course_id", nullable = false)
    private Long courseId;
    @Column(nullable = false)
    private String title;
    private String subtitle;
    private String summary;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Skill skill = Skill.GRAMMAR;
    @Column(name = "order_index", nullable = false)
    private int orderIndex;
    @Column(name = "estimated_minutes", nullable = false)
    private int estimatedMinutes = 10;
    @Column(name = "practice_pass_mark", nullable = false)
    private int practicePassMark = 70;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ContentStatus status = ContentStatus.DRAFT;

    @OneToMany(mappedBy = "lesson", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<LessonSection> sections = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "lesson_prerequisites", joinColumns = @JoinColumn(name = "lesson_id"))
    @Column(name = "prerequisite_lesson_id")
    private Set<Long> prerequisiteIds = new LinkedHashSet<>();

    @ElementCollection
    @CollectionTable(name = "lesson_vocabulary", joinColumns = @JoinColumn(name = "lesson_id"))
    @OrderColumn(name = "order_index")
    @Column(name = "vocabulary_id")
    private List<Long> vocabularyIds = new ArrayList<>();

    @ElementCollection
    @CollectionTable(name = "lesson_grammar_topics", joinColumns = @JoinColumn(name = "lesson_id"))
    @Column(name = "grammar_topic_id")
    private Set<Long> grammarTopicIds = new LinkedHashSet<>();

    @ElementCollection
    @CollectionTable(name = "lesson_media", joinColumns = @JoinColumn(name = "lesson_id"))
    @OrderColumn(name = "order_index")
    @Column(name = "media_id")
    private List<Long> mediaIds = new ArrayList<>();

    public Long getId() { return id; }
    public Long getCourseId() { return courseId; }
    public void setCourseId(Long courseId) { this.courseId = courseId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getSubtitle() { return subtitle; }
    public void setSubtitle(String subtitle) { this.subtitle = subtitle; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary; }
    public Skill getSkill() { return skill; }
    public void setSkill(Skill skill) { this.skill = skill; }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
    public int getEstimatedMinutes() { return estimatedMinutes; }
    public void setEstimatedMinutes(int estimatedMinutes) { this.estimatedMinutes = estimatedMinutes; }
    public int getPracticePassMark() { return practicePassMark; }
    public void setPracticePassMark(int practicePassMark) { this.practicePassMark = practicePassMark; }
    public ContentStatus getStatus() { return status; }
    public void setStatus(ContentStatus status) { this.status = status; }
    public List<LessonSection> getSections() { return sections; }
    public Set<Long> getPrerequisiteIds() { return prerequisiteIds; }
    public List<Long> getVocabularyIds() { return vocabularyIds; }
    public Set<Long> getGrammarTopicIds() { return grammarTopicIds; }
    public List<Long> getMediaIds() { return mediaIds; }

    public void addSection(LessonSection s) {
        s.setLesson(this);
        sections.add(s);
    }
}
