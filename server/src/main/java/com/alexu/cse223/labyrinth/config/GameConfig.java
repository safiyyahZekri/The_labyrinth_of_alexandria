package com.alexu.cse223.labyrinth.config;

import com.alexu.cse223.labyrinth.domain.creation.InhabitantFactory;
import com.alexu.cse223.labyrinth.domain.creation.StandardInhabitantFactory;
import com.alexu.cse223.labyrinth.domain.strategy.StrategyRegistry;
import com.alexu.cse223.labyrinth.facade.GameFacade;
import com.alexu.cse223.labyrinth.repository.GameRegistry;
import com.alexu.cse223.labyrinth.repository.GameRepository;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Wires the game's objects together for Spring. The domain classes stay free of Spring
 * annotations; this is the only place that knows how they are assembled.
 */
@Configuration
public class GameConfig {

    /** The singleton registry is handed to Spring, so everyone shares the same games. */
    @Bean
    public GameRepository gameRepository() {
        return GameRegistry.getInstance();
    }

    @Bean
    public InhabitantFactory inhabitantFactory() {
        return new StandardInhabitantFactory();
    }

    /** Assumes a no-argument constructor that registers the built-in levels. */
    @Bean
    public StrategyRegistry strategyRegistry() {
        return new StrategyRegistry();
    }

    @Bean
    public GameFacade gameFacade(GameRepository repository,
                                 StrategyRegistry strategies,
                                 InhabitantFactory factory) {
        return new GameFacade(repository, strategies, factory);
    }
}