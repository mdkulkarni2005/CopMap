package in.copmap.backend.notify;

import in.copmap.backend.users.User;

import java.util.List;

// One message to send to one or more recipients via one or more channels
public record NotificationEvent(
        String title,           // short heading: "Patrol Started", "Operation Cancelled"
        String body,            // detailed message
        List<User> recipients,  // who should receive it
        EventCategory category  // what kind of event (used for filtering / preferences later)
) {
    public enum EventCategory {
        OPERATION_STARTED,
        OPERATION_COMPLETED,
        OPERATION_CANCELLED,
        OFFICER_ASSIGNED,
        PATROL_STARTED,
        PATROL_COMPLETED
    }
}
