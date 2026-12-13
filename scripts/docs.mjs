// Regenerates the submitted reports from the code as it is now: runs the server tests (which write
// the JaCoCo coverage report) and the Javadoc, then copies both into docs/coverage/ and
// docs/javadoc/, replacing what was there. Run it on the submitted commit: npm run docs
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const mvnw = fileURLToPath(new URL('./mvnw.mjs', import.meta.url));

for (const goals of [['clean', 'test'], ['javadoc:javadoc']]) {
  const result = spawnSync(process.execPath, [mvnw, ...goals], { stdio: 'inherit' });
  if (result.status !== 0) {
    console.error(`\nmvnw ${goals.join(' ')} failed: docs/ was left as it was.`);
    process.exit(result.status ?? 1);
  }
}

const reports = [
  { from: 'server/target/site/jacoco', to: 'docs/coverage' },
  { from: 'server/target/reports/apidocs', to: 'docs/javadoc' },
];
for (const { from, to } of reports) {
  if (!existsSync(root + from)) {
    console.error(`\n${from} was not generated: docs/ was left as it was.`);
    process.exit(1);
  }
}
for (const { from, to } of reports) {
  rmSync(root + to, { recursive: true, force: true });
  cpSync(root + from, root + to, { recursive: true });
  console.log(`${from} -> ${to}`);
}
