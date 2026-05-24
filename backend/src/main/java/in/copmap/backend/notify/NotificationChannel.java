package in.copmap.backend.notify;

// All channels implement this. Spring auto-discovers every @Component
// that implements it and injects them as a List<NotificationChannel>.
public interface NotificationChannel {

    // Channel name for logs / config: "log", "email", "fcm"
    String name();

    // Whether this channel is enabled (controlled by application.yml)
    boolean isEnabled();

    // Actually send the notification
    void send(NotificationEvent event);
}
