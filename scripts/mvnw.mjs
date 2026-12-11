// Runs the Maven wrapper in server/ with the given arguments: mvnw.cmd on Windows, ./mvnw elsewhere.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const serverDir = fileURLToPath(new URL('../server/', import.meta.url));
const windows = process.platform === 'win32';
// Full path on Windows: cmd may not look in the working folder. Quoted, as it may contain spaces.
const command = windows ? `"${serverDir}mvnw.cmd"` : './mvnw';
const result = spawnSync(command, process.argv.slice(2), {
  cwd: serverDir,
  stdio: 'inherit',
  // A .cmd file can only be started through the shell on Windows.
  shell: windows,
});
process.exit(result.status ?? 1);
