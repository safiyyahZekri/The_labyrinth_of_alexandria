# The Labyrinth of Alexandria

CSE 223 (Programming 2) team project. A turn-based maze game: the hero walks from the entrance
to an exit while enemies hunt them. Wells cost a life, loopholes teleport the hero to their
partner, and gems give an extra life. The game runs on a Spring Boot server (Java 21); the player
uses an Angular client in the browser.

**Presentation video:** _link added at submission_

## Repository layout

| Folder | What is in it |
|---|---|
| `server/` | Spring Boot server: domain model, game engine, enemy strategies, REST API |
| `server/mazes/` | Maze files (`.txt` / `.json`), loaded when the server starts |
| `server/hard-seeds.txt` | HARD seeds prepared before deployment (decision 12) |
| `client/` | Angular 22 client |
| `scripts/` | The helpers behind `npm run build`, `npm start` and `npm test` |
| `Dockerfile`, `render.yaml` | Deploying the game online (see "Deploying online") |
| `docs/uml/` | Use-case, class and sequence diagrams: draw.io sources with PNG and PDF exports |
| `docs/javadoc/` | The server's generated Javadoc (open `index.html`) |
| `docs/coverage/` | The JaCoCo coverage report of the server tests (open `index.html`) |
| `docs/report.pdf` | The project report, with the pattern table and the contribution statement |

## Running it

You need JDK 21 (or newer) and Node.js 22.22+, 24.15+ or 26. From the repository root:

```
npm install        # installs the client's packages
npm run build      # builds the Angular client and packs it with the server into server/target/labyrinth.jar
npm start          # starts the game: open http://localhost:8080
```

The jar holds both the server and the client, so one process on port 8080 runs the whole game.
`npm start` runs it from the `server/` folder, because that is where the server looks for
`mazes/`. These commands work the same on Windows, macOS and Linux (`scripts/` picks `mvnw.cmd` or
`./mvnw`). `npm run build` skips the tests; `npm test` runs the server and client tests.

### Development (live reload)

```
cd server && ./mvnw spring-boot:run            # terminal 1: API on http://localhost:8080
cd client && npm install && npm start          # terminal 2: game on http://localhost:4200
```

In development the Angular dev server forwards every `/api/...` request to port 8080
(`client/proxy.conf.json`), so no CORS setup is needed.

## Deploying online

The `Dockerfile` builds the whole game (client inside the server jar) into one image that runs next
to `mazes/` and `hard-seeds.txt`. The server listens on the port in the `PORT` environment variable
(8080 if it is not set). It must run as **one** always-on instance, because games are kept in
memory; that rules out serverless hosts such as Vercel.

**Back4App Containers (free, no card):** sign up at back4app.com/containers with GitHub, create a
new **Container** app from this repository (branch `main`, Dockerfile at the root, port `8080`) and
deploy. The free plan has 256 MB of memory, which the `Dockerfile`'s Java settings fit.

**Render (free, may ask for a card):** choose **New > Blueprint** and pick this repository;
`render.yaml` sets up a free web service from the `Dockerfile`. Every push to `main` redeploys.

Free plans may sleep when nobody plays for a while: the next visit then takes up to a minute to
wake the server, and games in progress are lost. Open the link a minute before a demo.

To try the image locally: `docker build -t labyrinth .` then
`docker run -p 8080:8080 -m 256m labyrinth`, and open http://localhost:8080.

## Tests, coverage and Javadoc

| Command | What it does |
|---|---|
| `cd server && ./mvnw test` | Runs the server tests (JUnit 6, the version Spring Boot manages; Mockito; MockMvc for the controllers) and writes the coverage report to `server/target/site/jacoco/index.html` |
| `cd client && npx ng test --watch=false` | Runs the client tests (Vitest) |
| `cd server && ./mvnw javadoc:javadoc` | Generates the Javadoc into `server/target/reports/apidocs/` |
| `npm run docs` | Does both of the server ones and copies the reports into `docs/coverage/` and `docs/javadoc/` |

Server line coverage is **98.9%** (JaCoCo; nothing excluded). The copies in `docs/coverage/` and
`docs/javadoc/` were generated from the submitted commit.

## REST API

| Method and path | Does |
|---|---|
| `GET /api/mazes` | List the mazes (id, width, height, pathDifficulty), easiest path first |
| `GET /api/mazes/{id}` | A maze's layout: `{id, width, height, cells}`, where `cells[y][x]` is `WALL`, `FLOOR`, `ENTRANCE`, `EXIT`, `WELL` or `LOOPHOLE` |
| `POST /api/games` | Start a game: `{playerName, mazeId, level, seed?}` → 201 + game state |
| `GET /api/games/{id}` | Current game state |
| `POST /api/games/{id}/move` | `{direction: "UP"\|"DOWN"\|"LEFT"\|"RIGHT"}` → game state with this turn's events |
| `GET /api/games/{id}/hud` | Lives, position, turn, bearing to the exit, gems, level |
| `POST /api/games/{id}/restart` · `/pause` · `/resume` | Control the game |
| `DELETE /api/games/{id}` | Quit the game |

A game state is `{gameId, mazeId, playerName, level, status, turn, hero, lives, gemsCollected,
elapsedMillis, enemies, gems, events}`; `events` holds only the events of the turn just played.
Every error has the same JSON shape: `{status, error, message}`.

## Playing (client pages)

| Page | What happens |
|---|---|
| `/` start screen | Asks your name on the first visit (kept in the browser), then Start Game, Settings and Credits. Settings turns the menu music, the game sounds and the end-screen sounds on or off one by one, and can play the intro again |
| `/intro` intro story | Shown the first time you start a game: the hero (named after you) is about to submit the Programming II project at 23:41 when the submission office turns out to be in the basement, and runs into the labyrinth. Skip jumps to the maze browser |
| `/mazes` maze browser | A picture of every maze, from the easiest path to the hardest; pick one and a difficulty to start a game |
| `/game/{id}` game page | The board in the middle and the HUD on the left: hearts, compass to the nearest exit, time, turn, gems, position, level, and Pause / Resume / Restart / Quit. Arrow keys move, `P` pauses and resumes. The board follows the hero and shows the maze in fog of war |
| end screen | Opens over the game page when you win or lose. It replays the hero's last steps, then shows the submission office stamping the project in on a win, or the deadline passing at the hero's desk on a loss, then the score: turns, gems, times died and time. Skip (or Space / Enter / Esc) jumps to the score. Restart plays the same maze again; Quit deletes the game and goes back to `/` |

## Maze files

Put a `.txt` or `.json` file in `server/mazes/`. The file name is the maze id
(`catacomb-3.txt` → `catacomb-3`), and no code has to change. Legend: `#` wall, `.` floor,
`S` entrance (exactly one), `E` exit (at least one), `W` well, digits `1`-`9` loophole pairs
(each digit exactly twice). A `.txt` file has one row per line; a `.json` file is
`{"rows": ["...", "..."]}`. Size: 8 to 40 cells per side. A broken file stops the server at
start-up with an error that names the problem. The built-in mazes `catacomb-1` and `catacomb-2`
are always available as well.

## Assumptions

Where the specification is silent, this is what we assumed:

- **Turn-based only.** No real-time mode: nothing moves until the player moves.
- **Fog of war.** The hero sees about 4.5 cells around them, and not through walls. Cells seen
  earlier stay drawn, dimmed, with any gem on them; enemies show only while in sight. The fog is drawn by the
  client only and changes no rule: the server still sends the whole maze and every enemy.
- **The compass** points along a straight line to the nearest exit, not along a path.
- **Gems and enemies.** A gem may appear with probability 0.15 per turn, at most 3 on the board
  at once; every game has 2 enemies. These are the builder's defaults (`GameSessionBuilder`) and
  can be changed there.
- **The seed is optional.** `POST /api/games` without a `seed` gets a random one from the server;
  the same seed and the same moves replay the same game. The client never sends a seed.
- **The story is only presentation.** The intro, the hero's name, the 23:43 clock and the end
  scenes are drawn by the client from the events and the elapsed time the server sends. The
  client decides no rule: it never decides that a life was lost or that the game was won.
- **No persistence.** Games live in memory (`GameRegistry`) and are gone when the server
  restarts. The player's name, the sound settings and whether the intro was seen are kept in the
  browser (`localStorage`).
- **The HUD is pulled after each move** (`GET /api/games/{id}/hud`), not pushed: the server's
  `HudProjector` observer has already updated it from the turn's events by then.

## Team design decisions

The specification leaves the following points open; this is what we decided and why.

1. **Levels.** EASY = random walk. MEDIUM = greedy chase within a radius of 5 (Manhattan
   distance), random walk otherwise. HARD = shortest path (breadth-first search, recomputed
   every turn).
2. **HARD when the hero cannot be reached** (for example, after teleporting into an area that
   only a loophole leads to): the enemy wanders to a random neighbour, like EASY, until a path
   exists again. Standing still would look broken; wandering keeps the game alive.
3. **Where enemies may step.** Never on a wall, a well, a loophole or the entrance, and enemies
   never teleport. Loopholes stay off-limits even while the hero stands on one, so landing after
   a teleport is always safe, like the entrance after a respawn (an enemy next to the landing
   cell can still catch the hero on their next step). This rule lives in one place, `Maze.isEnterableByEnemy` / `enemyNeighbours`,
   and the three strategies and the engine all use it, so they can never disagree.
4. **The entrance is a safe cell.** After losing a life the hero respawns on the entrance.
   Because no enemy can stand on or step onto it, the hero loses at most one life per turn.
   After every lost life, all enemies also go back to the cells they started on (5+ steps away).
   Otherwise enemies could wait next to the entrance, and since the hero must move every turn,
   one death would lead to the next until the game is lost. Each life starts the chase afresh.
5. **Spawn safe zone.** Enemies start at least 5 steps (Manhattan distance) from the entrance,
   the MEDIUM sensing radius, so nobody is caught on turn 0. If a small maze has no room for
   that, any free floor cell is used, so a valid maze can always be played. Enemies also never
   start where, together, they would block every route to the exits (the hero cannot walk past
   an enemy): such a cell is skipped and another one drawn, with the same seeded randomness, so
   the same seed still gives the same game. Only a maze with a single route, where every cell
   would block, gets enemies on it anyway, so the game can still start.
6. **Errors.** Bad user input is rejected by the facade with `IllegalArgumentException` → 400;
   unknown game or maze → 404; moving in a finished or paused game → 409; wrong HTTP method → 405.
   A `NullPointerException` (from `Objects.requireNonNull` inside the domain) means a bug in the
   server, so it is answered with 500 and a generic message.
7. **Repeatable games.** All randomness comes from a seeded `RandomSource`; `Math.random()` is
   never used. The same seed and the same moves always give the same game.
8. **API path.** Moves are sent to `POST /api/games/{id}/move` (one move per request).
9. **Maze-design rule.** The hero cannot walk past an enemy (stepping onto it costs a life), so
   a corridor that is the only way to the exit is blocked for good once an enemy stands in it.
   So in every shipped maze, every cell where an enemy may start (a floor cell outside the spawn
   safe zone) can be walked around: block that one cell and an exit can still be reached.
   That means loops in the corridors, which also let a hero chased by a HARD enemy run around
   instead of being cornered. Wells sit at the side of a route, never as the only way through;
   loopholes help too, because enemies cannot follow through them. `ShippedMazesTest` checks
   this rule for the built-in mazes and every file in `server/mazes/`, so a new maze that
   breaks it fails the build.
10. **Elapsed time counts only real playing time.** The server measures it (the client only
    shows it, ticking between responses). It stops while the game is paused and once it is won
    or lost, and a restart sets it back to 0. The session gets its time from a `java.time.Clock`
    that is passed in, so tests use a clock they move by hand instead of sleeping.
11. **Keys and leaving a game.** `P` pauses and resumes; Restart has no key on purpose, so one
    wrong key press cannot throw a game away. Quit, on the end screen or in the HUD, deletes the
    game on the server; the HUD's Quit asks "Quit this game?" first, for the same reason. If the
    delete fails (for example the server is down) the player still goes back to the start
    screen, because they asked to leave and a game left on the server does no harm. Leaving the
    game page any other way (the browser's Back button) pauses a running game, so its clock stops
    and Forward comes back to it paused. Known limit: closing the tab leaves the game on the
    server until it restarts; the server never removes games by itself.
12. **HARD games start winnable.** Two HARD enemies are as fast as the hero, so some start cells
    leave no way to win at all, however well the player plays. Before a HARD game starts,
    `WinnableStartCheck` plays the game in advance: every position (hero cell + enemy cells),
    every hero move, and every random step a wandering enemy could take. It keeps the starts from
    which a perfect player who is willing to wait reaches an exit without ever being caught. If
    the drawn start fails, `GameSessionBuilder` draws the enemies again (up to 20 times, then it
    starts anyway). Because a lost life sends everyone back to their start (decision 4), one
    check covers the whole game. The enemies' step rule lives in `EnemyStepRule`, shared by the
    engine and the check, so the two cannot disagree; a test plays real games and checks that
    the engine always does something the check predicted. EASY and MEDIUM are not checked:
    their enemies wander or only chase when close, so they rarely corner the hero.
    **Nobody waits for the check.** On a large maze the check takes about a second, so it is done
    before deployment: `server/hard-seeds.txt` lists, for every shipped maze, 30 seeds whose HARD
    start already passed it. The server reads the file at start-up (under 0.1 s, no search) and
    remembers those answers (`CachingStartCheck`, a decorator), so a HARD game started without a
    seed takes one of them and starts at once, and so does every restart. The same seed still
    gives the same game. Each line carries a fingerprint of its maze's layout, so the seeds of a
    maze edited since are ignored. A maze the file does not cover (new or edited) gets seeds from
    a low-priority background thread once the server is up (`labyrinth.hard-seeds-per-maze`, 0
    turns it off); until it has one, a HARD game on it is checked while the player waits.

    **After changing a maze or the HARD rules**, regenerate the file from `server/` and commit it
    (seeds of unchanged mazes are kept, so only changed mazes are searched; all 24 from scratch
    take about 5 minutes):

    ```
    ./mvnw compile spring-boot:run -Dspring-boot.run.main-class=com.alexu.cse223.labyrinth.facade.PrepareHardSeeds
    ```

    `ShippedHardSeedsTest` fails if the file is out of date: a maze missing or changed, or a
    maze's first seed no longer passing the real check.

13. **Mazes are listed by path difficulty.** The maze menu goes from the easiest path to the
    hardest, judged on the layout alone (not the enemies or the level). `PathDifficulty` takes the
    shortest route from the entrance to the nearest exit (walls and wells block, a loophole
    carries the hero to its partner) and scores it as its number of steps plus 2 for every side
    opening along it, since each one is a chance to take a wrong turn in the fog. Mazes with the
    same score are listed by id.

## Patterns used

Strategy (enemy movement), Adapter (maze files → `MazeSource`), Facade (`GameFacade`), Builder
(`GameSessionBuilder`), Factory (`InhabitantFactory`), Singleton (`GameRegistry`), Observer
(`EventPublisher` → `HudProjector`, `EventLog`). Dependencies only point inward:
api / adapter / config → facade → repository → domain.
