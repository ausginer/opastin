// Weighs what a consumer's bundle has of packages/parts, minified and with Brotli.
// Run it from the repository's root: node .plan/checks/parts-1/size.mjs
import { brotliCompressSync } from 'node:zlib';
import { rolldown } from 'rolldown';

const ENTRY = new URL('../../../packages/parts/src/index.ts', import.meta.url).pathname;
const PARTS = 'AttributePart, PropertyPart, ContentPart, ListPart';
const ROWS = {
  everything: '*',
  'attach and render fresh': `{ ServerCursor, ServerNodes, FreshNodes, ${PARTS} }`,
  'only attach': `{ ServerCursor, ServerNodes, ${PARTS} }`,
  'only render fresh': `{ FreshNodes, ${PARTS} }`,
  'render fresh without lists': '{ FreshNodes, AttributePart, PropertyPart, ContentPart }',
  'only the string': '{ renderToString }',
};

for (const [name, names] of Object.entries(ROWS)) {
  const build = await rolldown({
    input: 'consumer',
    plugins: [
      {
        name: 'consumer',
        resolveId: (id) => (id === 'consumer' ? id : null),
        load: (id) => (id === 'consumer' ? `export ${names} from ${JSON.stringify(ENTRY)};` : null),
      },
    ],
  });
  const { output } = await build.generate({ format: 'esm', minify: true });
  await build.close();
  const { code } = output[0];
  console.log(`${name.padEnd(28)} ${String(code.length).padStart(6)} ${String(brotliCompressSync(code).length).padStart(6)}`);
}
