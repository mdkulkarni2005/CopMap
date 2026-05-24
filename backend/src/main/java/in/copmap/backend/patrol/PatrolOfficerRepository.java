package in.copmap.backend.patrol;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface PatrolOfficerRepository extends JpaRepository<PatrolOfficer, UUID> {

    // All assignments for a patrol (to list the officers)
    List<PatrolOfficer> findByPatrolId(UUID patrolId);

    // Check if an officer is already assigned to avoid duplicates
    boolean existsByPatrolIdAndOfficerId(UUID patrolId, UUID officerId);

    // Find a specific assignment (for removal)
    Optional<PatrolOfficer> findByPatrolIdAndOfficerId(UUID patrolId, UUID officerId);
}
