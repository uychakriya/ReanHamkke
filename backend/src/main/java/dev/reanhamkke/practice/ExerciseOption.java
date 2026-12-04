package dev.reanhamkke.practice;

import jakarta.persistence.*;

@Entity
@Table(name = "exercise_options")
public class ExerciseOption {
    public enum Side { LEFT, RIGHT }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exercise_id")
    private Exercise exercise;
    @Column(nullable = false)
    private String text;
    @Column(nullable = false)
    private boolean correct;
    @Enumerated(EnumType.STRING)
    private Side side;
    @Column(name = "match_key")
    private String matchKey;
    @Column(name = "order_position")
    private Integer orderPosition;
    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    public ExerciseOption() {}

    public ExerciseOption(String text, boolean correct, Side side, String matchKey, Integer orderPosition) {
        this.text = text;
        this.correct = correct;
        this.side = side;
        this.matchKey = matchKey;
        this.orderPosition = orderPosition;
    }

    public Long getId() { return id; }
    /** Test/seed helper; JPA assigns ids normally. */
    public void setIdForTesting(Long id) { this.id = id; }
    public Exercise getExercise() { return exercise; }
    void setExercise(Exercise exercise) { this.exercise = exercise; }
    public String getText() { return text; }
    public void setText(String text) { this.text = text; }
    public boolean isCorrect() { return correct; }
    public void setCorrect(boolean correct) { this.correct = correct; }
    public Side getSide() { return side; }
    public void setSide(Side side) { this.side = side; }
    public String getMatchKey() { return matchKey; }
    public void setMatchKey(String matchKey) { this.matchKey = matchKey; }
    public Integer getOrderPosition() { return orderPosition; }
    public void setOrderPosition(Integer orderPosition) { this.orderPosition = orderPosition; }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
}
