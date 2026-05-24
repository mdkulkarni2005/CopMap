package in.copmap.backend.users;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/me")
@RequiredArgsConstructor
public class MeController {

    private final UserService userService;

    @GetMapping
    public MeResponse getCurrentUser(@AuthenticationPrincipal Jwt jwt) {
        User user = userService.getOrCreateFromJwt(jwt);
        return MeResponse.from(user);
    }

    // PATCH /api/me/role  — body: { "role": "STATION_OFFICER" }
    // Used by the onboarding picker and the "Switch role" testing tool.
    @PatchMapping("/role")
    public MeResponse updateRole(
            @RequestBody ChangeRoleRequest req,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return MeResponse.from(userService.updateMyRole(jwt, req.role()));
    }

    public record ChangeRoleRequest(Role role) {}

    public record MeResponse(
            UUID id,
            String clerkUserId,
            String fullName,
            String email,
            String phone,
            String rank,
            Role role,
            boolean active,
            boolean onboarded,
            Instant createdAt
    ) {
        static MeResponse from(User u) {
            return new MeResponse(
                    u.getId(), u.getClerkUserId(), u.getFullName(),
                    u.getEmail(), u.getPhone(), u.getRank(),
                    u.getRole(), u.isActive(), u.isOnboarded(),
                    u.getCreatedAt()
            );
        }
    }
}
