// Runs a probe in the engines. In a clone at 3d53ba8 with experiment.patch applied and this folder in it, from its root:
//   node .plan/checks/parts-14/run.mjs <doubts|runtime-keys|fuzz> [with <variant>|with all] [chromium firefox webkit]
// A variant is one of variants.mjs, and fuzz is the one of parts-13. runtime-keys also runs the state before and the prototype, which it takes from git.
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, firefox, webkit } from 'playwright';
import { rolldown } from 'rolldown';
import { all, VARIANTS } from './variants.mjs';
const ENGINES = { chromium, firefox, webkit };
const [name, ...rest] = process.argv.slice(2);
const variant = rest[0] === 'with' ? rest[1] : null, given = variant ? rest.slice(2) : rest;
const change = variant === 'all' ? all : VARIANTS[variant];
const here = new URL('.', import.meta.url).pathname, ROOT = new URL('../../../', import.meta.url).pathname;
const at = (commit) => {
  const root = mkdtempSync(join(tmpdir(), 'parts-14-'));
  process.on('exit', () => { rmSync(root, { recursive: true }); });
  execFileSync('tar', ['-x', '-C', root], { input: execFileSync('git', ['archive', commit, 'packages/parts/src', 'packages/runtime/src'], { cwd: ROOT, maxBuffer: 1 << 28 }) });
  return root + '/';
};
const sides = name === 'runtime-keys' ? [['before', at('7b2e879')], ['prototype', at('3d53ba8')], ['experiment', ROOT]] : [['experiment', ROOT]];
for (const [side, root] of sides) {
  const build = await rolldown({ input: here + (name === 'fuzz' ? '../parts-13/' : '') + name + '.ts', tsconfig: false, plugins: [{
    name: 'sources',
    resolveId(id) {
      if (id === 'side') return '\0side';
      if (id === '@opastinjs/parts') return root + 'packages/parts/src/index.ts';
      if (id === '@preact/signals-core') return ROOT + 'node_modules/@preact/signals-core/dist/signals-core.mjs';
      return id.startsWith('runtime/') ? root + 'packages/runtime/src/' + id.slice(8) : null;
    },
    transform: (code, id) => (change && side === 'experiment' ? { code: change(code, id), map: null } : null),
    load: (id) => (id === '\0side' ? 'export const SIDE = ' + JSON.stringify(side) : null),
  }] });
  const { output } = await build.generate({ format: 'iife', name: 'probe' });
  await build.close();
  for (const engine of given.length > 0 ? given : Object.keys(ENGINES)) {
    const browser = await ENGINES[engine].launch(engine === 'chromium' ? { channel: 'chromium' } : {});
    const page = await browser.newPage();
    await page.setContent('<!doctype html><body></body>');
    await page.addScriptTag({ content: output[0].code });
    console.log('== ' + side + (variant ? ' with ' + variant : '') + ', ' + engine + ' ' + browser.version());
    for (const [key, value] of Object.entries(await page.evaluate(() => probe.main(3000)))) console.log(key + ': ' + JSON.stringify(value));
    await browser.close();
  }
}
