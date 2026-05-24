package in.copmap.backend.users;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

/**
 * Read-only list of users for officer pickers, mention boxes, etc.
 * Distinct from MeController (/api/me which only returns the caller).
 */
@RestController
@RequestMapping("/api/users")
@RequiredArgsConstructor
public class UsersController {

    private final UserRepository userRepository;

    // GET /api/users  — every officer in the system (used by assignment dropdowns)
    @GetMapping
    public List<UserSummary> list() {
        return userRepository.findAll().stream().map(UserSummary::from).toList();
    }

    // Minimal info — never leak the Clerk ID or anything sensitive
    public record UserSummary(
            UUID id,
            String fullName,
            String email,
            Role role,
            String rank,
            boolean active
    ) {
        static UserSummary from(User u) {
            return new UserSummary(u.getId(), u.getFullName(), u.getEmail(),
                    u.getRole(), u.getRank(), u.isActive());
        }
    }
}
