import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { brotliCompressSync } from 'node:zlib';
const require = createRequire(import.meta.url);
const babel = require('@babel/core');
const preset = require.resolve('babel-preset-solid');
const { rolldown } = await import(pathToFileURL('/workspaces/material-x/node_modules/rolldown/dist/index.mjs'));
const solid = {
  name: 'solid',
  async transform(code, id) {
    if (!id.endsWith('.jsx')) return;
    const r = await babel.transformAsync(code, { filename: id, babelrc: false, configFile: false, presets: [[preset, { moduleName: '@solidjs/web', generate: 'dom' }]] });
    return { code: r.code, moduleType: 'js' };
  },
};
const builds = {
  ours: 'bench/entry-ours.js', 'solid-signal': 'bench/entry-solid-signal.js', lit: 'bench/entry-lit.js', solid: 'bench/entry-solid.js',
  'size-ours': 'bench/ours.js', 'size-lit': 'bench/lit.js', 'size-solid': 'bench/solid.jsx',
  'country-test': 'country/test.js', 'country-app': 'country/app.js',
  'parts-preact': 'bench/entry-parts-preact.js', 'parts-alien': 'bench/entry-parts-alien.js', 'parts-sel-preact': 'bench/entry-parts-sel-preact.js', 'parts-sel-alien': 'bench/entry-parts-sel-alien.js',
  'size-parts-preact': 'bench/size-parts-preact.js', 'size-parts-alien': 'bench/size-parts-alien.js',
  'country-test-parts-preact': 'country/entry-test-preact.js', 'country-test-parts-alien': 'country/entry-test-alien.js',
  'compiled': 'bench/entry-compiled.js', 'probe-update': 'bench/entry-probe-update.js', 'size-compiled': 'bench/size-compiled.js',
  'country-test-compiled': 'country/entry-test-compiled.js', 'country-app-compiled': 'country/entry-app-compiled.js',
  'country-test-nested': 'country/entry-test-nested.js', 'country-app-nested': 'country/entry-app-nested.js',
  'country-app-parts-preact': 'country/entry-app-preact.js', 'country-app-parts-alien': 'country/entry-app-alien.js',
};
const sizes = {};
for (const [name, input] of Object.entries(builds)) {
  const b = await rolldown({ input, platform: 'browser', plugins: [solid] });
  const { output } = await b.write({ file: 'dist/' + name + '.js', format: 'esm', minify: true });
  if (name.startsWith('size-')) sizes[name.slice(5)] = { min: output[0].code.length, br: brotliCompressSync(output[0].code).length };
}
console.log(JSON.stringify(sizes));
