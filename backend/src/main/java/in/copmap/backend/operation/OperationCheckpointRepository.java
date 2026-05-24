package in.copmap.backend.operation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OperationCheckpointRepository extends JpaRepository<OperationCheckpoint, UUID> {
    List<OperationCheckpoint> findByOperationId(UUID operationId);
}
