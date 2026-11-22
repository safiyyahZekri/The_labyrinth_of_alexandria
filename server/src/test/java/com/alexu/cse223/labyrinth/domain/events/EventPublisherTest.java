package com.alexu.cse223.labyrinth.domain.events;

import static org.junit.jupiter.api.Assertions.assertDoesNotThrow;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.verifyNoInteractions;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InOrder;

class EventPublisherTest {

    private EventPublisher publisher;
    private GameEventListener firstListener;
    private GameEventListener secondListener;

    /** Runs before every test, so each test starts with a fresh publisher and fresh mocks. */
    @BeforeEach
    void setUp() {
        publisher = new EventPublisher();
        firstListener = mock(GameEventListener.class);
        secondListener = mock(GameEventListener.class);
    }

    /** GameEvent is abstract, so the tests use a minimal anonymous subclass as a sample event. */
    private GameEvent eventAtTurn(int turnNumber) {
        return new GameEvent(turnNumber) { };
    }

    @Test
    void publishWithNoListenersDoesNothing() {
        assertDoesNotThrow(() -> publisher.publish(eventAtTurn(1)));
    }

    @Test
    void publishDeliversTheEventToASubscribedListener() {
        GameEvent event = eventAtTurn(1);
        publisher.subscribe(firstListener);

        publisher.publish(event);

        verify(firstListener).onEvent(event);
    }

    @Test
    void publishDeliversTheEventToEverySubscribedListener() {
        GameEvent event = eventAtTurn(1);
        publisher.subscribe(firstListener);
        publisher.subscribe(secondListener);

        publisher.publish(event);

        verify(firstListener).onEvent(event);
        verify(secondListener).onEvent(event);
    }

    @Test
    void listenersAreNotifiedInTheOrderTheySubscribed() {
        GameEvent event = eventAtTurn(1);
        publisher.subscribe(firstListener);
        publisher.subscribe(secondListener);

        publisher.publish(event);

        InOrder order = inOrder(firstListener, secondListener);
        order.verify(firstListener).onEvent(event);
        order.verify(secondListener).onEvent(event);
    }

    @Test
    void eventsArriveInTheOrderTheyWerePublished() {
        GameEvent gemCollected = eventAtTurn(4);
        GameEvent lifeLost = eventAtTurn(4);
        publisher.subscribe(firstListener);

        publisher.publish(gemCollected);
        publisher.publish(lifeLost);

        InOrder order = inOrder(firstListener);
        order.verify(firstListener).onEvent(gemCollected);
        order.verify(firstListener).onEvent(lifeLost);
    }

    @Test
    void subscribingTheSameListenerTwiceNotifiesItOnlyOnce() {
        GameEvent event = eventAtTurn(1);
        publisher.subscribe(firstListener);
        publisher.subscribe(firstListener);

        publisher.publish(event);

        verify(firstListener).onEvent(event); // verify(...) alone means "exactly once"
    }

    @Test
    void subscribeRejectsNullListener() {
        assertThrows(IllegalArgumentException.class, () -> publisher.subscribe(null));
    }

    @Test
    void publishRejectsNullEventAndNotifiesNobody() {
        publisher.subscribe(firstListener);

        assertThrows(IllegalArgumentException.class, () -> publisher.publish(null));
        verifyNoInteractions(firstListener);
    }
}
