// Gives the source of both packages before the new interface and now.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rolldown } from 'rolldown';

export const BEFORE = '7b2e879';
const ROOT = new URL('../../../', import.meta.url).pathname;

/** Writes the packages of `BEFORE` to a new directory, and returns both roots. */
export function getRoots() {
  const before = mkdtempSync(join(tmpdir(), 'parts-12-'));
  process.on('exit', () => { rmSync(before, { recursive: true }); });
  execFileSync('tar', ['-x', '-C', before], {
    input: execFileSync('git', ['archive', BEFORE, 'packages/parts/src', 'packages/runtime/src'], { cwd: ROOT, maxBuffer: 1 << 28 }),
  });
  return { before: `${before}/`, after: ROOT };
}

/**
 * Bundles the modules in `sources`, by name. An import of `parts` inside `runtime` gets
 * the source of the same root.
 *
 * @param change - Changes a file of the packages.
 */
export async function bundle(sources, entry, { external = [], minify = true, format = 'esm', change = (code) => code } = {}) {
  const build = await rolldown({
    input: entry,
    external,
    tsconfig: false,
    plugins: [
      {
        name: 'sources',
        resolveId(id, importer) {
          if (id in sources) return `\0${id}`;
          if (id === '@opastinjs/parts') return importer.replace(/packages\/runtime\/.*/, 'packages/parts/src/index.ts');
          if (id === '@preact/signals-core' && !external.includes(id)) return `${ROOT}node_modules/@preact/signals-core/dist/signals-core.mjs`;
          return null;
        },
        load: (id) => sources[id.slice(1)] ?? null,
        transform: (code, id) => (id.includes('/packages/') ? { code: change(code, id), map: null } : null),
      },
    ],
  });
  const { output } = await build.generate({ format, minify, name: 'bundle' });
  await build.close();
  return output[0].code;
}
