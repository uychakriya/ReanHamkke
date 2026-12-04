package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.auth.RefreshTokenRepository;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.PageResponse;
import dev.reanhamkke.user.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional
public class AdminUserService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final UserMapper mapper;
    private final RefreshTokenRepository refreshTokens;
    private final JdbcTemplate jdbc;

    public AdminUserService(UserRepository users, RoleRepository roles, UserMapper mapper,
                            RefreshTokenRepository refreshTokens, JdbcTemplate jdbc) {
        this.users = users;
        this.roles = roles;
        this.mapper = mapper;
        this.refreshTokens = refreshTokens;
        this.jdbc = jdbc;
    }

    private AdminUserDto toDto(User u) {
        Long completed = jdbc.queryForObject(
                "SELECT count(*) FROM learning_progress WHERE user_id = ? AND state = 'COMPLETED'", Long.class, u.getId());
        return new AdminUserDto(mapper.toDto(u), u.getLastActiveAt(), completed == null ? 0 : completed);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminUserDto> list(String q, String role, Boolean active, int page, int size) {
        StringBuilder where = new StringBuilder(" WHERE 1=1");
        List<Object> args = new ArrayList<>();
        if (q != null && !q.isBlank()) {
            where.append(" AND (lower(u.email) LIKE ? OR lower(p.display_name) LIKE ?)");
            String like = "%" + q.trim().toLowerCase(Locale.ROOT) + "%";
            args.add(like);
            args.add(like);
        }
        if (role != null && !role.isBlank()) {
            where.append(" AND EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id "
                    + "WHERE ur.user_id = u.id AND r.name = ?)");
            args.add(role.trim().toUpperCase(Locale.ROOT));
        }
        if (active != null) {
            where.append(" AND u.active = ?");
            args.add(active);
        }
        String from = " FROM users u JOIN user_profiles p ON p.user_id = u.id";
        Long total = jdbc.queryForObject("SELECT count(*)" + from + where, Long.class, args.toArray());
        List<Object> pageArgs = new ArrayList<>(args);
        pageArgs.add(size);
        pageArgs.add((long) page * size);
        List<Long> ids = jdbc.queryForList("SELECT u.id" + from + where + " ORDER BY u.created_at DESC, u.id DESC LIMIT ? OFFSET ?",
                Long.class, pageArgs.toArray());
        Map<Long, User> byId = new HashMap<>();
        users.findAllById(ids).forEach(u -> byId.put(u.getId(), u));
        return PageResponse.of(ids.stream().map(byId::get).map(this::toDto).toList(), page, size, total == null ? 0 : total);
    }

    @Transactional(readOnly = true)
    public AdminUserDto get(Long id) {
        return toDto(users.findById(id).orElseThrow(() -> ApiException.notFound("User")));
    }

    public AdminUserDto setActive(Long actorId, Long id, boolean active) {
        if (actorId.equals(id) && !active) throw ApiException.badRequest("You cannot deactivate your own account");
        User u = users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
        u.setActive(active);
        u.touch();
        if (!active) refreshTokens.revokeAllForUser(id, Instant.now());
        return toDto(u);
    }

    public AdminUserDto setRoles(Long actorId, Long id, List<String> roleNames) {
        User u = users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
        Set<String> wanted = new TreeSet<>();
        roleNames.forEach(r -> wanted.add(r.trim().toUpperCase(Locale.ROOT)));
        if (!Set.of(Role.USER, Role.ADMIN).containsAll(wanted)) throw ApiException.badRequest("Roles must be USER and/or ADMIN");
        if (actorId.equals(id) && !wanted.contains(Role.ADMIN)) throw ApiException.badRequest("You cannot remove your own ADMIN role");
        u.getRoles().clear();
        wanted.forEach(r -> u.getRoles().add(roles.findByName(r).orElseThrow()));
        u.touch();
        refreshTokens.revokeAllForUser(id, Instant.now()); // force re-login so new roles land in the token
        return toDto(u);
    }
}
