// Times the hydration of 1,000 rows before and after a property that the user can't
// change is compared, in Chromium. The code from before runs twice, so the
// difference between its two readings is the noise. Run it from the repository's root:
//   node .plan/checks/parts-1/hydration.mjs [samples]
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';
import { rolldown } from 'rolldown';

const BEFORE = '36f804ffe052288bcab67f2d185d30d297ceae30';
const samples = Number(process.argv[2] ?? 60);
const directory = mkdtempSync(join(tmpdir(), 'opastin-hydration-'));
const archive = execFileSync('git', ['archive', BEFORE, 'packages/parts/src']);
execFileSync('tar', ['-x', '-C', directory], { input: archive });

const createSide = (entry) => `
  import { AttributePart, ContentPart, ListPart, PropertyPart, ServerCursor, ServerNodes, renderToString } from ${JSON.stringify(entry)};
  const ATTRIBUTE = { kind: 'attribute', name: 'class' }, CONTENT = { kind: 'content' };
  const COUNT = { kind: 'property', name: 'count', server: { attribute: 'count' } };
  const NOTE = { kind: 'property', name: 'note', server: 'text' };
  const TABLE = { chunks: ['<ul>', '</ul>'], holes: [CONTENT] };
  const ROWS = {
    'attribute and two texts': { chunks: ['<li', '><b>', '</b><i>', '</i></li>'], holes: [ATTRIBUTE, CONTENT, CONTENT] },
    'four properties as attributes': { chunks: ['<li><b', '></b><b', '></b><b', '></b><b', '></b></li>'], holes: [COUNT, COUNT, COUNT, COUNT] },
    'four properties as text': { chunks: ['<li><b>', '</b><b>', '</b><b>', '</b><b>', '</b></li>'], holes: [NOTE, NOTE, NOTE, NOTE] },
  };
  const ITEMS = Array.from({ length: 1000 }, (_, id) => ({ id, value: 'value ' + id }));
  export const html = (name) => renderToString({ template: TABLE, values: [ITEMS.map(({ value }) => ({ template: ROWS[name], values: ROWS[name].holes.map(() => value) }))] });
  export function hydrate(name, host) {
    const cursor = new ServerCursor(host);
    const table = new ServerNodes(TABLE, cursor);
    const list = new ListPart(table.place(), (item) => item.id, ({ value }, cursor) => {
      const nodes = new ServerNodes(ROWS[name], cursor);
      const parts = ROWS[name].holes.map((hole) => {
        const part = hole.kind === 'attribute' ? new AttributePart(nodes.element(), hole.name) : hole.kind === 'property' ? new PropertyPart(nodes.element(), hole) : new ContentPart(nodes.place());
        part.hydrate(value, cursor);
        return part;
      });
      nodes.end();
      return { nodes, parts, update() {}, dispose() {} };
    });
    list.hydrate(ITEMS, cursor);
    table.end();
    cursor.finish();
  }
  export const names = Object.keys(ROWS);`;

const sources = {
  before: createSide(join(directory, 'packages/parts/src/index.ts')),
  after: createSide(new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname),
  entry: `
    import * as before from 'before';
    import * as after from 'after';
    const quartile = (times) => times.sort((a, b) => a - b)[times.length >> 2];
    window.measure = (samples) => before.names.map((name) => {
      const sides = [before, after, before], times = [[], [], []], html = before.html(name);
      for (let sample = -10; sample < samples; sample++) {
        for (let i = 0; i < 3; i++) {
          const side = (i + sample + 10) % 3, host = document.createElement('div');
          host.innerHTML = html;
          const start = performance.now();
          sides[side].hydrate(name, host);
          const time = performance.now() - start;
          if (sample >= 0) times[side].push(time);
        }
      }
      return [name, ...times.map(quartile)];
    });`,
};

try {
  const build = await rolldown({
    input: 'entry',
    plugins: [
      {
        name: 'sources',
        resolveId: (id) => (id in sources ? `\0${id}` : null),
        load: (id) => sources[id.slice(1)] ?? null,
      },
    ],
  });
  const { output } = await build.generate({ format: 'esm', minify: true });
  await build.close();
  const browser = await chromium.launch({ channel: 'chromium' });
  const page = await browser.newPage();
  await page.addScriptTag({ type: 'module', content: output[0].code });
  await page.waitForFunction('window.measure');
  console.log(`Chromium ${browser.version()}, 1,000 rows, the lower quartile of ${samples} samples, in ms`);

  for (const [name, before, after, again] of await page.evaluate(`measure(${samples})`)) {
    console.log(`  ${name.padEnd(30)} before ${before.toFixed(2).padStart(6)}  after ${after.toFixed(2).padStart(6)}  before, again ${again.toFixed(2).padStart(6)}`);
  }

  await browser.close();
} finally {
  rmSync(directory, { recursive: true });
}
