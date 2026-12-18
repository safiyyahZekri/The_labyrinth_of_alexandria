package com.alexu.cse223.labyrinth.api;

import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;

import com.alexu.cse223.labyrinth.domain.creation.MazeNotFoundException;
import com.alexu.cse223.labyrinth.domain.model.CellType;
import com.alexu.cse223.labyrinth.facade.GameFacade;
import com.alexu.cse223.labyrinth.facade.dto.MazeLayoutDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeSummaryDto;

@WebMvcTest(MazeController.class)
class MazeControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private GameFacade facade;

    @Test
    void listMazesReturnsEveryMazeSummary() throws Exception {
        when(facade.listMazes()).thenReturn(List.of(
            new MazeSummaryDto("1", 10, 8, 20),
            new MazeSummaryDto("2", 15, 15, 42)));

        mockMvc.perform(get("/api/mazes"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].id").value("1"))
            .andExpect(jsonPath("$[0].width").value(10))
            .andExpect(jsonPath("$[0].height").value(8))
            .andExpect(jsonPath("$[0].pathDifficulty").value(20))
            .andExpect(jsonPath("$[1].id").value("2"))
            .andExpect(jsonPath("$[1].width").value(15))
            .andExpect(jsonPath("$[1].height").value(15))
            .andExpect(jsonPath("$[1].pathDifficulty").value(42));
    }

    @Test
    void listMazesReturnsAnEmptyArrayWhenThereAreNoMazes() throws Exception {
        when(facade.listMazes()).thenReturn(List.of());

        mockMvc.perform(get("/api/mazes"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));
    }

    @Test
    void getMazeReturnsTheSizeAndTheTerrainOfEveryCell() throws Exception {
        when(facade.getMazeLayout("m1")).thenReturn(new MazeLayoutDto("m1", 2, 2, List.of(
            List.of(CellType.WALL, CellType.FLOOR),
            List.of(CellType.ENTRANCE, CellType.EXIT))));

        mockMvc.perform(get("/api/mazes/m1"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.id").value("m1"))
            .andExpect(jsonPath("$.width").value(2))
            .andExpect(jsonPath("$.height").value(2))
            .andExpect(jsonPath("$.cells.length()").value(2))
            .andExpect(jsonPath("$.cells[0][0]").value("WALL"))
            .andExpect(jsonPath("$.cells[0][1]").value("FLOOR"))
            .andExpect(jsonPath("$.cells[1][0]").value("ENTRANCE"))
            .andExpect(jsonPath("$.cells[1][1]").value("EXIT"));
    }

    @Test
    void getMazeReturns404WhenTheMazeDoesNotExist() throws Exception {
        when(facade.getMazeLayout("nope")).thenThrow(new MazeNotFoundException("nope"));

        mockMvc.perform(get("/api/mazes/nope"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404))
            .andExpect(jsonPath("$.error").value("Not Found"))
            .andExpect(jsonPath("$.message").value("No maze with id 'nope'"));
    }
}
