package in.copmap.backend.operation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface OperationOfficerRepository extends JpaRepository<OperationOfficer, UUID> {
    List<OperationOfficer> findByOperationId(UUID operationId);
    boolean existsByOperationIdAndOfficerId(UUID operationId, UUID officerId);
    Optional<OperationOfficer> findByOperationIdAndOfficerId(UUID operationId, UUID officerId);
}
