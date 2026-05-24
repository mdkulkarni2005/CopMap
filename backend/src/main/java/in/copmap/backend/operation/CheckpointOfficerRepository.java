package in.copmap.backend.operation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CheckpointOfficerRepository extends JpaRepository<CheckpointOfficer, UUID> {
    List<CheckpointOfficer> findByCheckpointId(UUID checkpointId);
    boolean existsByCheckpointIdAndOfficerId(UUID checkpointId, UUID officerId);
    Optional<CheckpointOfficer> findByCheckpointIdAndOfficerId(UUID checkpointId, UUID officerId);
}
