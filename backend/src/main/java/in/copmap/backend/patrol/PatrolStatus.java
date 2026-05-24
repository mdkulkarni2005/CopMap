package in.copmap.backend.patrol;

public enum PatrolStatus {
    PLANNED,    // created, not yet started
    ACTIVE,     // officers on ground
    COMPLETED,  // finished normally
    CANCELLED   // called off
}
