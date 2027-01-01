// Runs one of the probes in the engines, one after another. From the repository's root:
//   node .plan/checks/parts-13/run.mjs <probe> [chromium firefox webkit]
// with probe, fuzz, fuzz-without-row-rule, runtime-questions or runtime-typed-text.
import { chromium, firefox, webkit } from 'playwright';
import { rolldown } from 'rolldown';
import { withoutRowRule } from '../parts-12/repair.mjs';
import { getRoots } from '../parts-12/sources.mjs';

const ENGINES = { chromium, firefox, webkit };
const [name, ...given] = process.argv.slice(2);
const names = given.length > 0 ? given : Object.keys(ENGINES);
const isMutated = name === 'fuzz-without-row-rule';
const roots = getRoots();
const here = new URL('.', import.meta.url).pathname;

async function bundle(root, isNow) {
  const build = await rolldown({
    input: `${here}${isMutated ? 'fuzz' : name}.ts`,
    tsconfig: false,
    plugins: [{
      name: 'sources',
      resolveId(id) {
        if (id === 'side') return '\0side';
        if (id === '@opastinjs/parts') return `${root}packages/parts/src/index.ts`;
        if (id === '@preact/signals-core') return `${roots.after}node_modules/@preact/signals-core/dist/signals-core.mjs`;
        return id.startsWith('runtime/') ? `${root}packages/runtime/src/${id.slice(8)}` : null;
      },
      load: (id) => (id === '\0side' ? `export const NOW = ${isNow}` : null),
      transform: (code, id) => (isMutated ? { code: withoutRowRule(code, id), map: null } : null),
    }],
  });
  const { output } = await build.generate({ format: 'iife', name: 'probe' });
  await build.close();
  return output[0].code;
}

const sides = name === 'runtime-typed-text' ? [['before', roots.before], ['now', roots.after]] : [['now', roots.after]];

for (const [side, root] of sides) {
  const code = await bundle(root, side === 'now');

  for (const engine of names) {
    const browser = await ENGINES[engine].launch(engine === 'chromium' ? { channel: 'chromium' } : {});
    const page = await browser.newPage();
    await page.setContent('<!doctype html><body></body>');
    await page.addScriptTag({ content: code });
    console.log(`== ${side}, ${engine} ${browser.version()}`);
    for (const [key, value] of Object.entries(await page.evaluate((count) => probe.main(count), isMutated ? 1500 : 3000))) {
      console.log(`${key}: ${JSON.stringify(value)}`);
    }
    await browser.close();
  }
}
