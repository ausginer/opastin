// Further mutations of the feature proof of #6, which checks/runtime-4 doesn't have. All tests of the package run, in Chromium.
// node further.mjs <root of a clone with built packages>
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const root = process.argv[2] + '/packages/runtime';
const MUTATIONS = [
  ['an effect that ends keeps its error', 'updates.ts', 'export function forgetFailure(run: () => void): void {\n  failures.delete(run);', 'export function forgetFailure(run: () => void): void {\n  void run;'],
  ['a run of an effect does not start the count again', 'updates.ts', 'export function noteRerun(): void {\n  quietRounds = 0;', 'export function noteRerun(): void {'],
  ['a new waiting thing does not start the count again', 'updates.ts', 'function wait(): void {\n  quietRounds = 0;\n', 'function wait(): void {\n'],
  ['after the last round, only the innermost runtimes start', 'updates.ts', '  if (!hasNextRound) {\n    settle();\n  }\n}', '}'],
  ['the runtimes start in the round that writes the fields', 'updates.ts', '    // The setter of a custom element can change the model.\n    if (hasNextRound) {\n      return;\n    }\n', ''],
  ['a place takes a fragment before it is made', 'bindings.ts', '      this.#part.write(this.#toContent(value));\n      // Only now, because a fragment that throws leaves the place as it was.\n      this.#shown = value;', '      this.#shown = value;\n      this.#part.write(this.#toContent(value));'],
  ['what an ended instance makes stays', 'scope.ts', '    if (this.#ended) {\n      runReported(stop);\n    } else {\n      (this.#stops ??= []).push(stop);\n    }', '    (this.#stops ??= []).push(stop);'],
  ['the order of a list that has gone stays', 'refs.ts', '        this.#orders.delete(block);\n        this.#change();\n', ''],
  ['the end of a mount is no batch', 'root.ts', '      batch(() => {\n        untracked(() => {\n          this.scope.end();\n        });\n      });', '      void [batch, untracked];\n      this.scope.end();'],
];
for (const [name, file, from, to] of MUTATIONS) {
  const path = root + '/src/' + file;
  const source = readFileSync(path, 'utf8');
  if (source.split(from).length !== 2) throw new Error(name + ': the text to change is not there once');
  try {
    writeFileSync(path, source.replace(from, () => to));
    const { stdout, stderr, status } = spawnSync('aube', ['exec', 'just', 'test', '--reporter=default'], { cwd: root, encoding: 'utf8', env: { ...process.env, OP_TEST_ENGINES: 'chromium', NO_COLOR: '1' }, timeout: 180_000 });
    const rows = [...new Set((stdout + stderr).split('\n').filter((line) => line.startsWith(' FAIL ')))];
    console.log([status === 0 ? 'SURVIVED' : 'fails   ', name, status === null ? 'no end' : rows.length + ' rows'].join(' | '));
    for (const row of rows.slice(0, 2)) console.log('    ' + row.replace(/^ FAIL\s+(?:\|[^|]*\|\s*)?/, ''));
  } finally {
    writeFileSync(path, source);
  }
}
console.log('done');
