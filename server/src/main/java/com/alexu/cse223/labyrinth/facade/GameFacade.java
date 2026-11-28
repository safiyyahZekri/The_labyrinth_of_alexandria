package com.alexu.cse223.labyrinth.facade;

import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.model.Direction;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.dto.GameStateDto;
import com.alexu.cse223.labyrinth.facade.dto.HudDto;
import com.alexu.cse223.labyrinth.facade.dto.MazeSummaryDto;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import java.util.List;

public class GameFacade {
    private final GameRepository repository;
    private final StrategyRegistry strategies;
    private final InhabitantFactory factory;

    public GameFacade(GameRepository repository, StrategyRegistry strategies, InhabitantFactory factory) {
        this.repository = repository;
        this.strategies = strategies;
        this.factory = factory;
    }

    public List<MazeSummaryDto> listMazes() {
        throw new UnsupportedOperationException("TODO");
    }

    public GameStateDto startGame(String playerName, String mazeId, String level, Long seed) {
        throw new UnsupportedOperationException("TODO");
    }

    public GameStateDto getGame(String gameId) {
        throw new UnsupportedOperationException("TODO");
    }

    public GameStateDto move(String gameId, Direction d) {
        throw new UnsupportedOperationException("TODO");
    }

    public HudDto getHud(String gameId) {
        throw new UnsupportedOperationException("TODO");
    }

    public GameStateDto restart(String gameId) {
        throw new UnsupportedOperationException("TODO");
    }

    public GameStateDto pause(String gameId) {
        throw new UnsupportedOperationException("TODO");
    }

    public GameStateDto resume(String gameId) {
        throw new UnsupportedOperationException("TODO");
    }

    public void deleteGame(String gameId) {
        throw new UnsupportedOperationException("TODO");
    }
}