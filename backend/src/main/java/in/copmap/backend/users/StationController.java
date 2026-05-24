package in.copmap.backend.users;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/stations")
@RequiredArgsConstructor
public class StationController {

    private final StationRepository stationRepository;

    // GET /api/stations  — list all stations (used to populate dropdowns)
    @GetMapping
    public List<StationResponse> list() {
        return stationRepository.findAll().stream()
                .map(StationResponse::from).toList();
    }

    // POST /api/stations  — create a new station
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public StationResponse create(@RequestBody CreateStationRequest req) {
        // Reject duplicate codes upfront with a clearer error
        if (stationRepository.findByCode(req.code()).isPresent()) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Station with code '" + req.code() + "' already exists");
        }
        Station station = Station.builder()
                .name(req.name())
                .code(req.code())
                .address(req.address())
                .build();
        return StationResponse.from(stationRepository.save(station));
    }

    public record CreateStationRequest(String name, String code, String address) {}

    public record StationResponse(UUID id, String name, String code, String address, Instant createdAt) {
        static StationResponse from(Station s) {
            return new StationResponse(s.getId(), s.getName(), s.getCode(), s.getAddress(), s.getCreatedAt());
        }
    }
}
