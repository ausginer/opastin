/**
 * The witness of the test "should wait until a cleared session is idle": runs it
 * ten times on each tree without a load of its own, and then ten times on each
 * at a load average of about 100.
 *
 *     node cleared-session.ts <repaired tree> <tree whose script ignores the status>
 *
 * It starts endless shells to reach that load, adjusts their number to the load
 * that the machine has without them, and kills exactly these when it ends.
 */
import { execFile, spawn, type ChildProcess } from 'node:child_process';
import { loadavg } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

const [repaired, defective] = process.argv.slice(2);
const TARGET = 100;
const RUNS = 10;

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

const run = async (tree: string): Promise<string> =>
  await new Promise((done) => {
    const before = readLoad();
    execFile(
      'node_modules/.bin/vitest',
      [
        'run',
        '--project',
        'repo',
        '--reporter',
        'verbose',
        '.scripts/coordinator/coordinator-commands.node.test.ts',
        '-t',
        'should wait until a cleared session is idle',
      ],
      { cwd: tree, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, NO_COLOR: '1' } },
      (error, out) => {
        const lines = out
          .split('\n')
          .filter((line) =>
            /^\s*(?:Tests |→ |[✓×] .*cleared session is idle)/u.test(line),
          )
          .map((line) => line.trim());
        done(
          [
            `exit ${error ? error.code : 0}, load ${before.toFixed(0)} to ${readLoad().toFixed(0)}`,
            ...new Set(lines),
          ].join('\n    '),
        );
      },
    );
  });

const runAll = async (): Promise<void> => {
  for (let n = 1; n <= RUNS; n += 1) {
    console.log(`repaired ${n}: ${await run(repaired!)}`);
    console.log(`defective ${n}: ${await run(defective!)}`);
  }
};

process.on('exit', () => {
  for (const shell of shells) {
    shell.kill('SIGKILL');
  }
});
for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => process.exit(1));
}

console.log('## Without a load of its own');
await runAll();

while (readLoad() < TARGET - 5) {
  adjust();
  await delay(10_000);
}

const timer = setInterval(adjust, 10_000);
console.log('\n## At a load average of about 100');
await runAll();
clearInterval(timer);
process.exit(0);
