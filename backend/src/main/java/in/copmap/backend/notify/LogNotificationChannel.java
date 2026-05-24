package in.copmap.backend.notify;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

// Always-on channel — writes notifications to the application log.
// Useful for development, audit trails, and acts as a fallback when
// Email/FCM are disabled.
@Slf4j
@Component
public class LogNotificationChannel implements NotificationChannel {

    @Override
    public String name() { return "log"; }

    @Override
    public boolean isEnabled() { return true; }   // log channel is always on

    @Override
    public void send(NotificationEvent event) {
        for (var recipient : event.recipients()) {
            log.info("📢 [{}] to={} email={} title='{}' body='{}'",
                    event.category(),
                    recipient.getFullName(),
                    recipient.getEmail(),
                    event.title(),
                    event.body());
        }
    }
}
