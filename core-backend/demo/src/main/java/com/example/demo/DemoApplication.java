package com.example.demo;

import io.github.cdimascio.dotenv.Dotenv;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.StandardEnvironment;
import org.springframework.scheduling.annotation.EnableAsync;

import java.util.Map;
import java.util.TreeMap;
import java.util.stream.Collectors;

@Slf4j
@EnableAsync
@SpringBootApplication
public class DemoApplication {

	public static void main(String[] args) {
		SpringApplication app = new SpringApplication(DemoApplication.class);

		Dotenv dotenv;
		try {
			dotenv = Dotenv.configure()
					.ignoreIfMissing()
					.ignoreIfMalformed()
					.load();

			Map<String, Object> envMap = new TreeMap<>();
			dotenv.entries().forEach(entry -> envMap.put(entry.getKey(), entry.getValue()));

			if (!envMap.isEmpty()) {
				log.info("Loaded {} keys from .env file — {}",
						envMap.size(),
						envMap.keySet().stream().sorted().collect(Collectors.joining(", ")));
			} else {
				log.warn(".env file missing or empty; falling back to shell env vars and application.properties defaults");
			}

			app.addInitializers(ctx -> {
				StandardEnvironment env = (StandardEnvironment) ctx.getEnvironment();
				env.getPropertySources().addFirst(new MapPropertySource("dotenv", envMap));
			});
		} catch (Exception e) {
			log.warn("Skipping .env loading ({}); using env vars and application.properties defaults", e.getMessage());
		}

		app.run(args);
	}

}
