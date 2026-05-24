package in.copmap.backend.location;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/locations")
@RequiredArgsConstructor
public class LocationController {

    private final LocationService locationService;

    // Officer's device calls this every N seconds to push their GPS fix
    // POST /api/locations
    @PostMapping
    public void push(@RequestBody LocationUpdate update) {
        locationService.push(update);
    }

    // Get last known location of one officer
    // GET /api/locations/officer/{officerId}
    @GetMapping("/officer/{officerId}")
    public LocationUpdate getForOfficer(@PathVariable UUID officerId) {
        return locationService.getForOfficer(officerId);
    }

    // Get last known locations of ALL officers on a patrol
    // GET /api/locations/patrol/{patrolId}
    @GetMapping("/patrol/{patrolId}")
    public List<LocationUpdate> getForPatrol(@PathVariable UUID patrolId) {
        return locationService.getForPatrol(patrolId);
    }

    // Get last known locations of ALL officers on an operation
    // GET /api/locations/operation/{operationId}
    @GetMapping("/operation/{operationId}")
    public List<LocationUpdate> getForOperation(@PathVariable UUID operationId) {
        return locationService.getForOperation(operationId);
    }
}
