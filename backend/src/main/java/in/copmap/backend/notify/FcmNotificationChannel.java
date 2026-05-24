package in.copmap.backend.notify;

import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

// Firebase Cloud Messaging — sends push notifications to mobile devices.
// Real implementation requires the Firebase Admin SDK + a service-account JSON
// from your Firebase project. For now this is a stub that logs the call — wire
// up firebase-admin when you have the credentials.
@Slf4j
@Component
public class FcmNotificationChannel implements NotificationChannel {

    @Value("${copmap.notifications.fcm.enabled:false}")
    private boolean enabled;

    @Override
    public String name() { return "fcm"; }

    @Override
    public boolean isEnabled() { return enabled; }

    @Override
    public void send(NotificationEvent event) {
        for (var recipient : event.recipients()) {
            // In production: look up recipient's FCM device tokens and call
            // FirebaseMessaging.getInstance().sendMulticast(...)
            log.info("📱 FCM would send to officerId={} ('{}') — title='{}'",
                    recipient.getId(), recipient.getFullName(), event.title());
        }
    }
}
