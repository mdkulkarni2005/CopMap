package in.copmap.backend.users;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.FetchType;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Index;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
        name = "users",
        indexes = {
                @Index(name = "idx_users_clerk_user_id", columnList = "clerkUserId", unique = true)
        }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue
    private UUID id;

    /** The "sub" claim from Clerk's JWT — our bridge to Clerk identity. */
    @Column(nullable = false, unique = true, length = 100)
    private String clerkUserId;

    @Column(nullable = false, length = 200)
    private String fullName;

    /** Indian police rank text — Constable / SI / Inspector / ACP etc. */
    @Column(length = 50)
    private String rank;

    /** Application role — drives RBAC. */
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Role role;

    @Column(length = 20)
    private String phone;

    @Column(length = 200)
    private String email;

    /** The station this user is posted to. Lazy-loaded — only fetched if you ask for it. */
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "station_id")
    private Station station;

    @Column(nullable = false)
    private boolean active;

    // True once the user has confirmed (or chosen) their role on the
    // onboarding screen. Existing rows default to TRUE at the DB level so
    // old users don't get re-prompted; brand new rows are explicitly set
    // to FALSE in UserService.createFromJwt.
    @Column(nullable = false, columnDefinition = "boolean default true")
    @Builder.Default
    private boolean onboarded = true;

    @CreationTimestamp
    @Column(nullable = false, updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;
}
