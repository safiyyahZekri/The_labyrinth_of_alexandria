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

import com.alexu.cse223.labyrinth.facade.GameFacade;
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
            new MazeSummaryDto("1", 10, 8),
            new MazeSummaryDto("2", 15, 15)));

        mockMvc.perform(get("/api/mazes"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(2))
            .andExpect(jsonPath("$[0].id").value("1"))
            .andExpect(jsonPath("$[0].width").value(10))
            .andExpect(jsonPath("$[0].height").value(8))
            .andExpect(jsonPath("$[1].id").value("2"))
            .andExpect(jsonPath("$[1].width").value(15))
            .andExpect(jsonPath("$[1].height").value(15));
    }

    @Test
    void listMazesReturnsAnEmptyArrayWhenThereAreNoMazes() throws Exception {
        when(facade.listMazes()).thenReturn(List.of());

        mockMvc.perform(get("/api/mazes"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.length()").value(0));
    }
}