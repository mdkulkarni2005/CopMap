package in.copmap.backend.operation;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface OperationRepository extends JpaRepository<Operation, UUID> {

    List<Operation> findByStationIdOrderByScheduledStartDesc(UUID stationId);

    List<Operation> findByTypeOrderByScheduledStartDesc(OperationType type);

    List<Operation> findByStatusOrderByScheduledStartDesc(OperationStatus status);

    List<Operation> findByStationIdAndTypeOrderByScheduledStartDesc(UUID stationId, OperationType type);

    List<Operation> findByStationIdAndStatusOrderByScheduledStartDesc(UUID stationId, OperationStatus status);
}
