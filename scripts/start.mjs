// Starts the built game (server + client in one jar) from server/, where the server finds mazes/.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const serverDir = fileURLToPath(new URL('../server/', import.meta.url));
const jar = 'target/labyrinth.jar';
if (!existsSync(new URL('../server/' + jar, import.meta.url))) {
  console.error('server/' + jar + ' is missing: run "npm run build" first.');
  process.exit(1);
}
console.log('Starting the game: open http://localhost:8080 once the server is up (Ctrl+C stops it).');
const result = spawnSync('java', ['-jar', jar], { cwd: serverDir, stdio: 'inherit' });
process.exit(result.status ?? 1);
