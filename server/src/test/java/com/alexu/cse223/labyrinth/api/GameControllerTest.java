package com.alexu.cse223.labyrinth.api;

import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.WebMvcTest;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.alexu.cse223.labyrinth.domain.creation.MazeNotFoundException;
import com.alexu.cse223.labyrinth.domain.exceptions.GameFinishedException;
import com.alexu.cse223.labyrinth.domain.exceptions.GameNotFoundException;
import com.alexu.cse223.labyrinth.domain.exceptions.IllegalMoveException;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.model.GameStatus;
import com.alexu.cse223.labyrinth.domain.model.Position;
import com.alexu.cse223.labyrinth.facade.GameFacade;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.HudDto;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;

import org.springframework.http.MediaType;

@WebMvcTest(GameController.class)
class GameControllerTest {

    @Autowired
    private MockMvc mockMvc;

    @MockitoBean
    private GameFacade facade;

    private GameStateDto sampleState(GameStatus status, int turn) {
        return new GameStateDto(
            "45", "maze-1", "usf", "hard", status, turn,
            new Position(0, 0), 3, 0, 0L,
            List.of(), List.of(), List.of());
    }


    @Test
    void startGameReturnsTheGameState() throws Exception {

        GameStateDto gameStateDto = new GameStateDto(
            "45",
            "maze-1",
            "usf",
            "hard",
            GameStatus.IN_PROGRESS,
            0,
            new Position(0, 0),
            3,
            0,
            0L,
            List.of(), List.of(), List.of()
        );
        
        String json = """
            {"playerName":"usf","mazeId":"1","level":"hard","seed":100}
            """;
            
        when(facade.startGame("usf", "1", "hard", 100L)).thenReturn(gameStateDto);
        
        mockMvc.perform(post("/api/games")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isCreated())
            .andExpect(jsonPath("$.gameId").value("45"))
            .andExpect(jsonPath("$.playerName").value("usf"))
            .andExpect(jsonPath("$.level").value("hard"))
            .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
            .andExpect(jsonPath("$.turn").value(0))
        ;
    }

    @Test 
    void startGameReturns400WhenLevelIsNotValid() throws Exception {
        String json = """
            {"playerName":"usf","mazeId":"1","level":"ghlt","seed":100}
            """;

        String message = "Invalid Level";

        when(facade.startGame("usf", "1", "ghlt", 100L)).thenThrow(new IllegalArgumentException(message));
        
        mockMvc.perform(post("/api/games")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.error").value("Bad Request"))
            .andExpect(jsonPath("$.message").value(message))
        ;

    }

    @Test 
    void startGameReturns400WhenPlayerNameIsBlank() throws Exception {
        String json = """
            {"playerName":"","mazeId":"1","level":"hard","seed":100}
            """;

        String message = "Player Name Can Not Be Blank";

        when(facade.startGame("", "1", "hard", 100L)).thenThrow(new IllegalArgumentException(message));
        
        mockMvc.perform(post("/api/games")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.error").value("Bad Request"))
            .andExpect(jsonPath("$.message").value(message))
        ;

    }
    
    @Test
    void startGameReturns404WhenMazeDoesNotExist() throws Exception {
        MazeNotFoundException ex = new MazeNotFoundException("nope");
        when(facade.startGame("usf", "nope", "hard", 100L)).thenThrow(ex);

        String json = """
            {"playerName":"usf","mazeId":"nope","level":"hard","seed":100}
            """;

        mockMvc.perform(post("/api/games")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404))
            .andExpect(jsonPath("$.error").value("Not Found"))
            .andExpect(jsonPath("$.message").value(ex.getMessage()));
    }
    
    @Test
    void getGameReturnsTheGameState() throws Exception {
        GameStateDto gameStateDto = new GameStateDto(
            "45",
            "maze-1",
            "usf",
            "hard",
            GameStatus.IN_PROGRESS,
            10,
            new Position(0, 0),
            3,
            0,
            0L,
            List.of(), List.of(), List.of()
        );

        when(facade.getGame("45")).thenReturn(gameStateDto);

        mockMvc.perform(get("/api/games/45"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.gameId").value("45"))
            .andExpect(jsonPath("$.mazeId").value("maze-1"));
    }

    @Test
    void gameStateJsonIncludesGemsCollectedAndElapsedMillis() throws Exception {
        GameStateDto paused = new GameStateDto(
            "45", "maze-1", "usf", "hard", GameStatus.PAUSED, 4,
            new Position(1, 1), 2, 3, 12_500L,
            List.of(), List.of(), List.of());
        when(facade.getGame("45")).thenReturn(paused);

        mockMvc.perform(get("/api/games/{id}", "45"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.status").value("PAUSED"))
            .andExpect(jsonPath("$.gemsCollected").value(3))
            .andExpect(jsonPath("$.elapsedMillis").value(12500));
    }

    @Test
    void getGameReturns404WhenGameDoesNotExist() throws Exception {

        String message = "no game exist with id 45";
        
        when(facade.getGame("45")).thenThrow(new GameNotFoundException(message));

        mockMvc.perform(get("/api/games/45"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404))
            .andExpect(jsonPath("$.error").value("Not Found"))
            .andExpect(jsonPath("$.message").value(message));
    }
    
    @Test
    void moveReturnsTheStateAfterTheTurn() throws Exception {
        

        GameStateDto gameStateDto = new GameStateDto(
            "45",
            "maze-1",
            "usf",
            "hard",
            GameStatus.IN_PROGRESS,
            0,
            new Position(0, 3),
            3,
            0,
            0L,
            List.of(), List.of(), List.of()
        );

        String json = """
            {"direction":"DOWN"}
            """;


        when(facade.move("45",Direction.DOWN)).thenReturn(gameStateDto);

        mockMvc.perform(post("/api/games/{id}/move","45")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.gameId").value("45"))
            .andExpect(jsonPath("$.playerName").value("usf"))
            .andExpect(jsonPath("$.level").value("hard"))
            .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
            .andExpect(jsonPath("$.turn").value(0))
        ;

    }

    @Test 
    void moveReturns400WhenWrongMoveIsPlayed() throws Exception {

        String json = """
            {"direction":"DOWN"}
            """;

        String message = "Illegal Move";
        
        when(facade.move("45",Direction.DOWN)).thenThrow(new IllegalMoveException(message));

        mockMvc.perform(post("/api/games/{id}/move","45")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.error").value("Bad Request"))
            .andExpect(jsonPath("$.message").value(message))
        ;

    }

    @Test 
    void moveReturns409WhenGameIsFinished() throws Exception {

        String json = """
            {"direction":"DOWN"}
            """;

        String message = "Game Finished";
        
        when(facade.move("45",Direction.DOWN)).thenThrow(new GameFinishedException(message));

        mockMvc.perform(post("/api/games/{id}/move","45")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isConflict())
            .andExpect(jsonPath("$.status").value(409))
            .andExpect(jsonPath("$.error").value("Conflict"))
            .andExpect(jsonPath("$.message").value(message))
        ;

    }

    @Test
    void move_withInvalidDirection_returns400ErrorResponse() throws Exception {
        mockMvc.perform(post("/api/games/{id}/move", "any-id")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{\"direction\":\"SIDEWAYS\"}"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.status").value(400))
            .andExpect(jsonPath("$.error").value("Bad Request"))
            .andExpect(jsonPath("$.message").exists());
    }

    @Test
    void move_withMalformedJson_returns400ErrorResponse() throws Exception {
        mockMvc.perform(post("/api/games/{id}/move", "any-id")
                .contentType(MediaType.APPLICATION_JSON)
                .content("{bad json"))
            .andExpect(status().isBadRequest())
            .andExpect(jsonPath("$.message").exists());
    }

    @Test
    void aNullInsideTheServerIsABugAndReturns500() throws Exception {
        String json = """
            {"direction":"DOWN"}
            """;

        when(facade.move("45", Direction.DOWN)).thenThrow(new NullPointerException("d"));

        mockMvc.perform(post("/api/games/{id}/move", "45")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json))
            .andExpect(status().isInternalServerError())
            .andExpect(jsonPath("$.status").value(500))
            .andExpect(jsonPath("$.error").value("Internal Server Error"))
            .andExpect(jsonPath("$.message").value("Unexpected server error"));
    }

    @Test
    void getHudReturnsTheHudValues() throws Exception {
        HudDto hud = new HudDto(3, new Position(1, 2), 7, 90.0, 2, "hard");

        when(facade.getHud("45")).thenReturn(hud);

        mockMvc.perform(get("/api/games/{id}/hud", "45"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.lives").value(3))
            .andExpect(jsonPath("$.position.x").value(1))
            .andExpect(jsonPath("$.position.y").value(2))
            .andExpect(jsonPath("$.turn").value(7))
            .andExpect(jsonPath("$.bearingDegrees").value(90.0))
            .andExpect(jsonPath("$.gemsCollected").value(2))
            .andExpect(jsonPath("$.level").value("hard"));
    }

    @Test
    void restartReturnsTheFreshState() throws Exception {
        when(facade.restart("45")).thenReturn(sampleState(GameStatus.IN_PROGRESS, 0));

        mockMvc.perform(post("/api/games/{id}/restart", "45"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.gameId").value("45"))
            .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
            .andExpect(jsonPath("$.turn").value(0));
    }

    @Test
    void pauseReturnsThePausedState() throws Exception {
        when(facade.pause("45")).thenReturn(sampleState(GameStatus.PAUSED, 5));

        mockMvc.perform(post("/api/games/{id}/pause", "45"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.gameId").value("45"))
            .andExpect(jsonPath("$.status").value("PAUSED"));
    }

    @Test
    void resumeReturnsTheRunningState() throws Exception {
        when(facade.resume("45")).thenReturn(sampleState(GameStatus.IN_PROGRESS, 5));

        mockMvc.perform(post("/api/games/{id}/resume", "45"))
            .andExpect(status().isOk())
            .andExpect(jsonPath("$.gameId").value("45"))
            .andExpect(jsonPath("$.status").value("IN_PROGRESS"));
    }

    private static final String MISSING_GAME = "No game with id 'zzz'";

    private void assertGameNotFound(ResultActions result) throws Exception {
        result.andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404))
            .andExpect(jsonPath("$.error").value("Not Found"))
            .andExpect(jsonPath("$.message").value(MISSING_GAME));
    }

    @Test
    void moveReturns404WhenGameDoesNotExist() throws Exception {
        String json = """
            {"direction":"UP"}
            """;

        when(facade.move("zzz", Direction.UP))
            .thenThrow(new GameNotFoundException(MISSING_GAME));

        assertGameNotFound(mockMvc.perform(post("/api/games/{id}/move", "zzz")
            .contentType(MediaType.APPLICATION_JSON)
            .content(json)));
    }

    @Test
    void getHudReturns404WhenGameDoesNotExist() throws Exception {
        when(facade.getHud("zzz")).thenThrow(new GameNotFoundException(MISSING_GAME));

        assertGameNotFound(mockMvc.perform(get("/api/games/{id}/hud", "zzz")));
    }

    @Test
    void restartReturns404WhenGameDoesNotExist() throws Exception {
        when(facade.restart("zzz")).thenThrow(new GameNotFoundException(MISSING_GAME));

        assertGameNotFound(mockMvc.perform(post("/api/games/{id}/restart", "zzz")));
    }

    @Test
    void pauseReturns404WhenGameDoesNotExist() throws Exception {
        when(facade.pause("zzz")).thenThrow(new GameNotFoundException(MISSING_GAME));

        assertGameNotFound(mockMvc.perform(post("/api/games/{id}/pause", "zzz")));
    }

    @Test
    void resumeReturns404WhenGameDoesNotExist() throws Exception {
        when(facade.resume("zzz")).thenThrow(new GameNotFoundException(MISSING_GAME));

        assertGameNotFound(mockMvc.perform(post("/api/games/{id}/resume", "zzz")));
    }

    @Test
    void deleteGameReturns204WithNoBody() throws Exception {
        mockMvc.perform(delete("/api/games/{id}", "45"))
            .andExpect(status().isNoContent())
            .andExpect(content().string(""));

        verify(facade).deleteGame("45");
    }

    @Test
    void deleteGameReturns404WhenGameDoesNotExist() throws Exception {
        doThrow(new GameNotFoundException(MISSING_GAME))
            .when(facade).deleteGame("zzz");

        assertGameNotFound(mockMvc.perform(delete("/api/games/{id}", "zzz")));
    } 
    
    @Test
    void unknownUrlReturns404ErrorResponse() throws Exception {
        mockMvc.perform(get("/api/does-not-exist"))
            .andExpect(status().isNotFound())
            .andExpect(jsonPath("$.status").value(404))
            .andExpect(jsonPath("$.error").value("Not Found"))
            .andExpect(jsonPath("$.message").value("No such endpoint"));
    }

    @Test
    void wrongHttpMethodReturns405ErrorResponse() throws Exception {
        // /move only accepts POST, so a GET should be rejected
        mockMvc.perform(get("/api/games/{id}/move", "45"))
            .andExpect(status().isMethodNotAllowed())
            .andExpect(jsonPath("$.status").value(405))
            .andExpect(jsonPath("$.error").value("Method Not Allowed"))
            .andExpect(jsonPath("$.message").value("HTTP method not supported here"));
    }

}
