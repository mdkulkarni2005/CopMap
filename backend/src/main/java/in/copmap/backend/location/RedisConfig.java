package in.copmap.backend.location;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.data.redis.connection.RedisConnectionFactory;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.data.redis.serializer.Jackson2JsonRedisSerializer;
import org.springframework.data.redis.serializer.StringRedisSerializer;

@Configuration
public class RedisConfig {

    // ObjectMapper that knows how to serialize Java 8+ time types (Instant, etc.)
    @Bean
    public ObjectMapper redisObjectMapper() {
        ObjectMapper mapper = new ObjectMapper();
        mapper.registerModule(new JavaTimeModule());
        // Write Instant as ISO string ("2026-05-19T...") not as array
        mapper.disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
        return mapper;
    }

    // RedisTemplate<String, LocationUpdate>:
    //   - key   = plain String  (e.g. "copmap:location:officer:uuid")
    //   - value = LocationUpdate serialised as JSON
    @Bean
    public RedisTemplate<String, LocationUpdate> locationRedisTemplate(
            RedisConnectionFactory factory,
            ObjectMapper redisObjectMapper
    ) {
        RedisTemplate<String, LocationUpdate> template = new RedisTemplate<>();
        template.setConnectionFactory(factory);

        // Keys are plain strings
        template.setKeySerializer(new StringRedisSerializer());
        template.setHashKeySerializer(new StringRedisSerializer());

        // Values are JSON-serialised LocationUpdate objects
        Jackson2JsonRedisSerializer<LocationUpdate> valueSerializer =
                new Jackson2JsonRedisSerializer<>(redisObjectMapper, LocationUpdate.class);
        template.setValueSerializer(valueSerializer);
        template.setHashValueSerializer(valueSerializer);

        return template;
    }
}
