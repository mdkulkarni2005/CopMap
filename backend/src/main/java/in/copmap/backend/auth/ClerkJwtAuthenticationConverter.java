package in.copmap.backend.auth;

import in.copmap.backend.users.Role;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.convert.converter.Converter;
import org.springframework.security.authentication.AbstractAuthenticationToken;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.server.resource.authentication.JwtAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;

/**
 * Turns a verified Clerk JWT into a Spring {@link AbstractAuthenticationToken}
 * carrying the user's app role as a {@code ROLE_*} authority.
 *
 * <p>Spring's OAuth2 resource-server has already verified signature, issuer,
 * and expiry by the time this runs.
 */
@Component
public class ClerkJwtAuthenticationConverter
        implements Converter<Jwt, AbstractAuthenticationToken> {

    private final String roleClaim;
    private final Role defaultRole;

    public ClerkJwtAuthenticationConverter(
            @Value("${copmap.auth.role-claim}") String roleClaim,
            @Value("${copmap.auth.default-role}") Role defaultRole
    ) {
        this.roleClaim = roleClaim;
        this.defaultRole = defaultRole;
    }

    @Override
    public AbstractAuthenticationToken convert(Jwt jwt) {
        Role role = extractRole(jwt);

        Collection<GrantedAuthority> authorities = List.of(
                new SimpleGrantedAuthority("ROLE_" + role.name())
        );

        // principalName = Clerk's "sub" claim (their user_xxx id)
        return new JwtAuthenticationToken(jwt, authorities, jwt.getSubject());
    }

    private Role extractRole(Jwt jwt) {
        String claimValue = jwt.getClaimAsString(roleClaim);
        if (claimValue == null || claimValue.isBlank()) {
            return defaultRole;
        }
        try {
            return Role.valueOf(claimValue.toUpperCase());
        } catch (IllegalArgumentException unknownRole) {
            return defaultRole;
        }
    }
}
