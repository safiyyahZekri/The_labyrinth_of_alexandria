package com.alexu.cse223.labyrinth;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Starts the game server: Spring Boot finds the controllers and the configuration in this
 * package and below, wires them together and serves the REST API (and the built client, if any)
 * on port 8080.
 */
@SpringBootApplication
public class LabyrinthServerApplication {

	/**
	 * Not used: Spring Boot starts the application through {@link #main(String[])}.
	 */
	protected LabyrinthServerApplication() {
		// nothing to set up
	}

	/**
	 * Starts the server and keeps it running until the process is stopped.
	 *
	 * @param args command-line arguments, passed on to Spring Boot (for example
	 *             {@code --server.port=9090})
	 */
	public static void main(String[] args) {
		SpringApplication.run(LabyrinthServerApplication.class, args);
	}

}
