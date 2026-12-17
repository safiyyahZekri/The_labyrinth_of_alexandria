package com.alexu.cse223.labyrinth;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

// No HARD warm-up: it would keep a core busy while the other tests run.
@SpringBootTest(properties = "labyrinth.hard-seeds-per-maze=0")
class LabyrinthServerApplicationTests {

	@Test
	void contextLoads() {
	}

}
