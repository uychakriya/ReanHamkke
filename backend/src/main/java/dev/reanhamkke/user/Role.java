package dev.reanhamkke.user;

import jakarta.persistence.*;

@Entity
@Table(name = "roles")
public class Role {
    public static final String USER = "USER";
    public static final String ADMIN = "ADMIN";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Short id;

    @Column(nullable = false, unique = true)
    private String name;

    public Short getId() { return id; }
    public String getName() { return name; }
}
