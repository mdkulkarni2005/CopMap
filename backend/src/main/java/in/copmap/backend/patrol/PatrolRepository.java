package in.copmap.backend.patrol;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface PatrolRepository extends JpaRepository<Patrol, UUID> {

    // All patrols for a given station (used by station officers)
    List<Patrol> findByStationIdOrderByScheduledStartDesc(UUID stationId);

    // All patrols in a given status (e.g., all ACTIVE patrols)
    List<Patrol> findByStatusOrderByScheduledStartDesc(PatrolStatus status);

    // Patrols for a station filtered by status
    List<Patrol> findByStationIdAndStatusOrderByScheduledStartDesc(UUID stationId, PatrolStatus status);
}
