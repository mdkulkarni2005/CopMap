package in.copmap.backend.users;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Slf4j
@Service
@RequiredArgsConstructor
public class UserService {

    private final UserRepository userRepository;

    @Value("${copmap.auth.role-claim}")
    private String roleClaim;

    @Value("${copmap.auth.default-role}")
    private Role defaultRole;

    /**
     * Look up the local {@link User} row for an authenticated Clerk JWT.
     * If the row doesn't exist yet (first-time login), create it.
     *
     * @param jwt the verified Clerk JWT from Spring Security
     * @return the persisted local user record
     */
    @Transactional
    public User getOrCreateFromJwt(Jwt jwt) {
        String clerkUserId = jwt.getSubject();

        return userRepository.findByClerkUserId(clerkUserId)
                .map(existing -> syncFromJwt(existing, jwt))
                .orElseGet(() -> createFromJwt(jwt));
    }

    /**
     * Change the calling user's own role and mark them as onboarded.
     * Used by the role-picker UI on first login + the "Switch role" tool
     * for testing different RBAC perspectives.
     */
    @Transactional
    public User updateMyRole(Jwt jwt, Role newRole) {
        User user = userRepository.findByClerkUserId(jwt.getSubject())
                .orElseThrow(() -> new IllegalStateException("User not found"));
        user.setRole(newRole);
        user.setOnboarded(true);
        log.info("User {} switched role to {}", user.getId(), newRole);
        return user;        // dirty-tracked save, no explicit .save() needed
    }

    private User syncFromJwt(User user, Jwt jwt) {
        String email    = jwt.getClaimAsString("email");
        String fullName = extractFullName(jwt);
        String phone    = jwt.getClaimAsString("phone_number");

        boolean changed = false;
        if (email != null && !email.equals(user.getEmail()))       { user.setEmail(email);       changed = true; }
        if (fullName != null && !fullName.equals(user.getFullName())) { user.setFullName(fullName); changed = true; }
        if (phone != null && !phone.equals(user.getPhone()))       { user.setPhone(phone);       changed = true; }

        if (changed) {
            log.debug("Synced profile for clerkUserId={}", user.getClerkUserId());
        }
        return user;
    }

    private User createFromJwt(Jwt jwt) {
        String clerkUserId = jwt.getSubject();
        Role role = resolveRole(jwt);

        User newUser = User.builder()
                .clerkUserId(clerkUserId)
                .fullName(extractFullName(jwt))
                .email(jwt.getClaimAsString("email"))
                .phone(jwt.getClaimAsString("phone_number"))
                .role(role)
                .active(true)
                .onboarded(false)            // first-time users must pick a role
                .build();

        User saved = userRepository.save(newUser);
        log.info("First-time login: created User id={} clerkUserId={} role={}",
                saved.getId(), clerkUserId, role);
        return saved;
    }

    private Role resolveRole(Jwt jwt) {
        String raw = jwt.getClaimAsString(roleClaim);
        if (raw == null || raw.isBlank()) return defaultRole;
        try {
            return Role.valueOf(raw.toUpperCase());
        } catch (IllegalArgumentException unknownRole) {
            return defaultRole;
        }
    }

    private String extractFullName(Jwt jwt) {
        String name = jwt.getClaimAsString("name");
        if (name != null && !name.isBlank()) return name;

        String first = jwt.getClaimAsString("given_name");
        String last  = jwt.getClaimAsString("family_name");
        String combined = ((first == null ? "" : first) + " " + (last == null ? "" : last)).trim();
        if (!combined.isBlank()) return combined;

        // Last resort — username, or fall back to Clerk id
        String username = jwt.getClaimAsString("username");
        return (username != null && !username.isBlank()) ? username : jwt.getSubject();
    }
}
