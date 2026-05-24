package in.copmap.backend.notify;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

import java.util.List;

@Slf4j
@Service
@RequiredArgsConstructor
public class NotificationService {

    // Spring auto-injects EVERY @Component that implements NotificationChannel
    // into this list — Log, Email, FCM all get wired in automatically.
    private final List<NotificationChannel> channels;

    // @Async — runs in a background thread so callers (operation start/complete)
    // aren't blocked waiting for email/FCM to send.
    @Async
    public void notify(NotificationEvent event) {
        if (event.recipients() == null || event.recipients().isEmpty()) {
            log.debug("Skipping notification — no recipients");
            return;
        }

        for (NotificationChannel channel : channels) {
            if (!channel.isEnabled()) continue;
            try {
                channel.send(event);
            } catch (Exception e) {
                // One channel failing must not break the others
                log.error("Channel '{}' failed for category {}: {}",
                        channel.name(), event.category(), e.getMessage());
            }
        }
    }
}
