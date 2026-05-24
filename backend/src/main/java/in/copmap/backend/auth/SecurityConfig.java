package in.copmap.backend.auth;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.config.http.SessionCreationPolicy;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@EnableMethodSecurity
public class SecurityConfig {

    private final ClerkJwtAuthenticationConverter clerkJwtConverter;

    public SecurityConfig(ClerkJwtAuthenticationConverter clerkJwtConverter) {
        this.clerkJwtConverter = clerkJwtConverter;
    }

    @Bean
    public SecurityFilterChain filterChain(HttpSecurity http) throws Exception {
        http
                // 1. No browser sessions — every request must carry a JWT.
                .sessionManagement(session ->
                        session.sessionCreationPolicy(SessionCreationPolicy.STATELESS))

                // 2. CSRF off — we're a stateless API consumed by an SPA over HTTPS.
                .csrf(AbstractHttpConfigurer::disable)

                // 3. CORS — allow our Next.js frontend to call us.
                .cors(cors -> cors.configurationSource(corsSource()))

                // 4. URL-level access rules.
                .authorizeHttpRequests(auth -> auth
                        // health + info: anyone (used by Docker / Railway liveness probes)
                        .requestMatchers("/actuator/health", "/actuator/info").permitAll()
                        // preflight OPTIONS requests: anyone
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        // WebSocket handshake — auth is enforced on the REST API that writes data
                        .requestMatchers("/ws/**", "/ws-sockjs/**").permitAll()
                        // everything else: authenticated only
                        .anyRequest().authenticated())

                // 5. Plug in OAuth2 Resource Server with our Clerk-aware converter.
                .oauth2ResourceServer(oauth2 -> oauth2
                        .jwt(jwt -> jwt.jwtAuthenticationConverter(clerkJwtConverter)));

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsSource() {
        CorsConfiguration cfg = new CorsConfiguration();
        cfg.setAllowedOriginPatterns(List.of(
                "http://localhost:*",          // any localhost port (3000 dev, 5173 test page, etc.)
                "https://copmap.vercel.app"    // future prod frontend
        ));
        cfg.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        cfg.setAllowedHeaders(List.of("Authorization", "Content-Type", "Accept"));
        cfg.setExposedHeaders(List.of("Content-Disposition"));   // for PDF downloads later
        cfg.setAllowCredentials(true);
        cfg.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", cfg);
        return source;
    }
}
