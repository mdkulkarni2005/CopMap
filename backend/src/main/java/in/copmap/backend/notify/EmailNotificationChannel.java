package in.copmap.backend.notify;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Component;

@Slf4j
@Component
@RequiredArgsConstructor
public class EmailNotificationChannel implements NotificationChannel {

    private final JavaMailSender mailSender;

    // Toggle from application.yml: copmap.notifications.email.enabled
    @Value("${copmap.notifications.email.enabled:false}")
    private boolean enabled;

    // From-address for outgoing emails (Gmail account used for SMTP)
    @Value("${copmap.notifications.email.from:noreply@copmap.in}")
    private String fromAddress;

    @Override
    public String name() { return "email"; }

    @Override
    public boolean isEnabled() { return enabled; }

    @Override
    public void send(NotificationEvent event) {
        for (var recipient : event.recipients()) {
            // Skip officers without an email on file
            if (recipient.getEmail() == null || recipient.getEmail().isBlank()) {
                log.warn("Skipping email — no address for officer {}", recipient.getId());
                continue;
            }

            try {
                SimpleMailMessage msg = new SimpleMailMessage();
                msg.setFrom(fromAddress);
                msg.setTo(recipient.getEmail());
                msg.setSubject("[CopMap] " + event.title());
                msg.setText(event.body());
                mailSender.send(msg);
                log.info("Email sent to {}", recipient.getEmail());
            } catch (Exception e) {
                // Don't blow up the API call — just log and continue
                log.error("Failed to send email to {}: {}", recipient.getEmail(), e.getMessage());
            }
        }
    }
}
