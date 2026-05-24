package in.copmap.backend;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync   // turns on background-thread execution for @Async methods (notifications)
public class CopmapBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(CopmapBackendApplication.class, args);
	}

}
