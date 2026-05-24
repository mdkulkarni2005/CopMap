package in.copmap.backend.users;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    /** Look up the local User row by their Clerk identity (sub claim). */
    Optional<User> findByClerkUserId(String clerkUserId);

    /** Check existence without loading the row — used during JWT-driven user sync. */
    boolean existsByClerkUserId(String clerkUserId);
}
