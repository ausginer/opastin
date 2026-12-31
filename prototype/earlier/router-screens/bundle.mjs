import { pathToFileURL } from 'node:url'; import { mkdirSync, writeFileSync } from 'node:fs'; import { brotliCompressSync as br } from 'node:zlib'; import { render } from './ui/server.js';
const { rolldown } = await import(pathToFileURL('/workspaces/material-x/node_modules/rolldown/dist/index.mjs')); mkdirSync('dist/screens', { recursive: true });
const b = await rolldown({ input: { client: 'src/client.ts', 'screens/search.client': 'src/screens/search.client.ts', 'screens/country.client': 'src/screens/country.client.ts' }, platform: 'browser', treeshake: { moduleSideEffects: false }, transform: { jsx: { runtime: 'automatic', importSource: 'ui' } } });
const { output } = await b.write({ dir: 'dist', format: 'esm', minify: true, entryFileNames: '[name].js', chunkFileNames: 'shared.js' });
for (const s of ['search', 'country']) { const { Page } = await import('./out/screens/' + s + '.js'); writeFileSync('dist/screens/' + s + '.html', render(Page, () => {})); }
console.log(output.map((o) => o.fileName + ' ' + br(o.code).length).join(', '), 'br; markup in js:', output.some((o) => /jsx|All countries/.test(o.code)));
