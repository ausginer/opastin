// Weighs what a consumer's bundle has of packages/runtime and packages/parts, without
// the signal engine, minified and with Brotli. Run it from the repository's root:
//   node .plan/checks/runtime-4/size.mjs
import { brotliCompressSync } from 'node:zlib';
import { rolldown } from 'rolldown';

const SOURCE = new URL('../../../packages/runtime/src/', import.meta.url).pathname;
const BINDINGS = 'attribute, content, property, list, keyed, fragment, instance, elementRef, OptionalRef, RowRefs';
// name, what it imports from the public entry, and from the generated code's
const ROWS = [
  ['mount', 'mount'],
  ['mount, a view with text', 'mount', 'content, fragment, instance'],
  ['mount, a view with attributes', 'mount', 'attribute, content, fragment, instance'],
  ['mount, every kind of hole', 'mount, effect', BINDINGS],
  ['hydrate', 'hydrate'],
  ['hydrate, every kind of hole', 'hydrate, effect', BINDINGS],
  ['both, every kind of hole', 'mount, hydrate, effect', BINDINGS],
  ['renderToString', 'renderToString'],
  ['renderToString, components', 'renderToString, stringifyProps, createContext, provide', 'renderComponent'],
];

console.log(`${''.padEnd(30)} minified brotli  has`);

for (const [name, names, generated] of ROWS) {
  const code = [
    `export { ${names} } from ${JSON.stringify(`${SOURCE}index.ts`)};`,
    generated ? `export { ${generated} } from ${JSON.stringify(`${SOURCE}generated.ts`)};` : '',
  ].join('');
  const build = await rolldown({
    input: 'consumer',
    external: ['@preact/signals-core'],
    plugins: [
      {
        name: 'consumer',
        resolveId: (id) => (id === 'consumer' ? id : null),
        load: (id) => (id === 'consumer' ? code : null),
      },
    ],
  });
  const { output } = await build.generate({ format: 'esm', minify: true });
  const plain = await build.generate({ format: 'esm' });
  await build.close();
  const classes = ['Mismatch', 'ServerCursor', 'ServerNodes'].filter((className) => new RegExp(`${className} = class|class ${className}`, 'u').test(plain.output[0].code));
  console.log(`${name.padEnd(30)} ${String(output[0].code.length).padStart(8)} ${String(brotliCompressSync(output[0].code).length).padStart(6)}  ${classes.join(', ')}`);
}
