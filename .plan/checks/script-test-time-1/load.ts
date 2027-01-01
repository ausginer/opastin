/**
 * The witness of #9's property 1: runs the two tests that the finding names ten
 * times on each tree, in turn, and then every script test of the first tree
 * once, all at a load average of about 100.
 *
 *     node load.ts <repaired tree> <tree of main>
 *
 * It starts endless shells to reach that load, adjusts their number to the load
 * that the machine has without them, and kills exactly these when it ends.
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { loadavg } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const [repaired, main] = process.argv.slice(2);
const TARGET = 100;
const RUNS = 10;
const NAMES =
  'should refuse each owner-reserved path|should let another role run status and failures alone';

const shells: ChildProcess[] = [];

const readLoad = (): number => loadavg()[0]!;

const adjust = (): void => {
  const missing = Math.round((TARGET - readLoad()) / 4);

  for (let n = 0; n < missing; n += 1) {
    shells.push(spawn('sh', ['-c', 'while :; do :; done'], { stdio: 'ignore' }));
  }

  for (const shell of shells.splice(0, Math.max(-missing, 0))) {
    shell.kill('SIGKILL');
  }
};

const run = async (tree: string, args: readonly string[]): Promise<string> =>
  await new Promise((done) => {
    const start = Date.now();
    const before = readLoad();
    execFile(
      'node_modules/.bin/vitest',
      ['run', '--project', 'repo', ...args],
      { cwd: tree, maxBuffer: 64 * 1024 * 1024 },
      (error, out) => {
        const lines = out
          .split('\n')
          .filter((line) => /^\s*(?:Tests|FAIL|Error: Test timed)|timed out/u.test(line))
          .map((line) => line.trim());
        done(
          [
            `exit ${error ? error.code : 0}, ${((Date.now() - start) / 1000).toFixed(1)} s, load ${before.toFixed(0)} to ${readLoad().toFixed(0)}, ${shells.length} shells`,
            ...new Set(lines),
          ].join('\n    '),
        );
      },
    );
  });

process.on('exit', () => {
  for (const shell of shells) {
    shell.kill('SIGKILL');
  }
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => process.exit(1));
}

console.log(`load without the shells: ${readLoad().toFixed(0)}`);

while (readLoad() < TARGET - 5) {
  adjust();
  await delay(10_000);
}

const timer = setInterval(adjust, 10_000);
const two = ['.scripts/coordinator/coordinator.node.test.ts', '-t', NAMES];

for (let n = 1; n <= RUNS; n += 1) {
  console.log(`repaired ${n}: ${await run(repaired!, two)}`);
  console.log(`main ${n}: ${await run(main!, two)}`);
}

console.log(`repaired, every script test: ${await run(repaired!, [])}`);
clearInterval(timer);
process.exit(0);
