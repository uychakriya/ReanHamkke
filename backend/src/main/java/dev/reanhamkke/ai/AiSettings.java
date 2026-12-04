package dev.reanhamkke.ai;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "ai_settings")
public class AiSettings extends BaseEntity {
    @Id
    private Short id = 1;
    @Column(nullable = false)
    private String provider;
    @Column(nullable = false)
    private String model;
    private boolean enabled;
    @Column(name = "feature_explain")
    private boolean featureExplain;
    @Column(name = "feature_translate")
    private boolean featureTranslate;
    @Column(name = "feature_correct_writing")
    private boolean featureCorrectWriting;
    @Column(name = "feature_examples")
    private boolean featureExamples;
    @Column(name = "rate_limit_per_minute")
    private int rateLimitPerMinute;

    public String getProvider() { return provider; }
    public void setProvider(String provider) { this.provider = provider; }
    public String getModel() { return model; }
    public void setModel(String model) { this.model = model; }
    public boolean isEnabled() { return enabled; }
    public void setEnabled(boolean enabled) { this.enabled = enabled; }
    public boolean isFeatureExplain() { return featureExplain; }
    public void setFeatureExplain(boolean v) { this.featureExplain = v; }
    public boolean isFeatureTranslate() { return featureTranslate; }
    public void setFeatureTranslate(boolean v) { this.featureTranslate = v; }
    public boolean isFeatureCorrectWriting() { return featureCorrectWriting; }
    public void setFeatureCorrectWriting(boolean v) { this.featureCorrectWriting = v; }
    public boolean isFeatureExamples() { return featureExamples; }
    public void setFeatureExamples(boolean v) { this.featureExamples = v; }
    public int getRateLimitPerMinute() { return rateLimitPerMinute; }
    public void setRateLimitPerMinute(int rateLimitPerMinute) { this.rateLimitPerMinute = rateLimitPerMinute; }
}
