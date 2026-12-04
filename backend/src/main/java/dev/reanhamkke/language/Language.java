package dev.reanhamkke.language;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "languages")
public class Language extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(nullable = false, unique = true)
    private String code;
    @Column(nullable = false)
    private String name;
    @Column(name = "native_name", nullable = false)
    private String nativeName;
    @Column(nullable = false)
    private boolean active = true;
    @Column(name = "order_index", nullable = false)
    private int orderIndex;

    public Long getId() { return id; }
    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public String getNativeName() { return nativeName; }
    public void setNativeName(String nativeName) { this.nativeName = nativeName; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
    public int getOrderIndex() { return orderIndex; }
    public void setOrderIndex(int orderIndex) { this.orderIndex = orderIndex; }
}
