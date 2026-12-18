# The Labyrinth of Alexandria

**[▶ Play it online](https://thelabyrinthofalexandria-production.up.railway.app/)**

It's 23:41 and your Programming II project is due at midnight. The submission office is in the
basement, and the basement is a labyrinth. Find the exit before the hooded figures find you.

A turn-based maze game for CSE 223 (Programming 2) at Alexandria University: a Spring Boot server
(Java 21) runs the game, and an Angular client draws it in the browser.

<p align="center">
  <img src="docs/screenshots/start-menu.png" width="49%" alt="Start menu">
  <img src="docs/screenshots/in-game.png" width="49%" alt="Playing a maze in the fog">
</p>

## How to play

- **Arrow keys** move the hero one cell per turn; enemies move after you. **P** pauses.
- Reach any **exit** door to win. Walking into an enemy costs a life: you start with 3, and gems can raise that to 5.
- **Wells** cost a life too. **Loopholes** (blue swirls) teleport you to their twin.
  **Gems** appear now and then; each one is an extra life.
- You only see a few cells around you; the **compass** points to the nearest exit.
- 24 mazes, listed from the easiest path to the hardest, and three levels:
  **EASY** (enemies wander), **MEDIUM** (they chase when close),
  **HARD** (they always take the shortest path to you, and the game only starts
  where a perfect player can still escape).

## Run it locally

You need JDK 21+ and Node.js 22.22+, 24.15+ or 26. From the repository root:

```
npm install
npm run build
npm start          # then open http://localhost:8080
```

For development with live reload, run `cd server && ./mvnw spring-boot:run` in one terminal and
`cd client && npm start` in another, then open http://localhost:4200.

## Tests

```
npm test           # server (JUnit, ~3 min) and client (Vitest)
npm run docs       # regenerates docs/coverage/ and docs/javadoc/
```

Server line coverage is **98.9%** (JaCoCo, nothing excluded).

## Deploying

The `Dockerfile` builds the whole game, client included, into one image. The live game runs on
[Railway](https://railway.com) from that Dockerfile: every push to `main` redeploys it. The
server reads its port from `PORT` (8080 by default) and must run as a single always-on instance,
because games are kept in memory.

To try the image yourself: `docker build -t labyrinth .` then `docker run -p 8080:8080 labyrinth`.

## Repository layout

| Path | What is in it |
|---|---|
| `server/` | Spring Boot server: domain model, game engine, enemy strategies, REST API |
| `server/mazes/` | Maze files, loaded at start-up: add a file to add a maze |
| `server/hard-seeds.txt` | HARD games prepared in advance, so they start instantly |
| `client/` | Angular client |
| `scripts/` | The helpers behind the `npm` commands |
| `docs/DESIGN.md` | Patterns, design decisions, assumptions, REST API, maze file format |
| `docs/uml/` | Use-case, class and sequence diagrams |
| `docs/report.pdf` | The project report |
| `docs/javadoc/`, `docs/coverage/` | Generated Javadoc and coverage report (open `index.html`) |
| `docs/maze-preview.html` | Every maze on one page, with its shortest route |
