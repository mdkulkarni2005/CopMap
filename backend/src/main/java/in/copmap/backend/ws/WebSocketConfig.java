package in.copmap.backend.ws;

import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        // Dashboards subscribe to topics like "/topic/locations/patrol/{uuid}"
        // /topic is the broadcast prefix — one message goes to all subscribers
        registry.enableSimpleBroker("/topic");

        // Messages from clients TO the server go under /app (we don't use client-sent
        // messages here — clients only subscribe — but Spring requires this)
        registry.setApplicationDestinationPrefixes("/app");
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        String[] origins = { "http://localhost:*", "https://copmap.vercel.app" };

        // Raw STOMP-over-WebSocket — clients use ws://host/ws
        registry.addEndpoint("/ws")
                .setAllowedOriginPatterns(origins);

        // SockJS fallback at /ws-sockjs for browsers without native WebSocket
        registry.addEndpoint("/ws-sockjs")
                .setAllowedOriginPatterns(origins)
                .withSockJS();
    }
}
