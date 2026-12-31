import { createRequire } from 'node:module'; import { pathToFileURL } from 'node:url'; import { writeFileSync } from 'node:fs'; import { brotliCompressSync } from 'node:zlib';
const { rolldown } = await import(pathToFileURL('/workspaces/material-x/node_modules/rolldown/dist/index.mjs'));
for (const name of ['client', 'client.fixed']) { const minify = false;
  const b = await rolldown({ input: 'src/' + name + '.ts', platform: 'browser', resolve: { conditionNames: ['browser', 'import', 'default'] }, transform: { jsx: { runtime: 'automatic', importSource: 'ui' } } });
  const { output } = await b.generate({ format: 'esm', minify }); const code = output[0].code;
  writeFileSync('out/' + name + '.bundle.js', code);
  
}
