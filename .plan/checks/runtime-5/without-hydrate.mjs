// Weighs what the `hydrate` methods of packages/parts add to a bundle that only mounts:
// the most that a split of its parts could save. Minified and with Brotli, without the
// signal engine. It needs a build of `parts`. Run it from the repository's root:
//   node .plan/checks/runtime-5/without-hydrate.mjs
import { brotliCompressSync } from 'node:zlib';
import { rolldown } from 'rolldown';

const SOURCE = new URL('../../../packages/runtime/src/', import.meta.url).pathname;
const ROWS = [
  ['a view with text', 'content, fragment, instance'],
  ['a view with attributes', 'attribute, content, fragment, instance'],
  ['every kind of hole', 'attribute, content, property, list, keyed, fragment, instance, elementRef, OptionalRef, RowRefs'],
];

async function weigh(generated, isSplit) {
  let removed = 0;
  const build = await rolldown({
    input: 'consumer',
    external: ['@preact/signals-core'],
    plugins: [
      {
        name: 'consumer',
        resolveId: (id) => (id === 'consumer' ? id : null),
        load: (id) =>
          id === 'consumer'
            ? `export { mount } from ${JSON.stringify(`${SOURCE}index.ts`)}; export { ${generated} } from ${JSON.stringify(`${SOURCE}generated.ts`)};`
            : null,
        transform(code, id) {
          if (!isSplit || !/parts\/\w+-part\.js$/u.test(id)) return null;
          const split = code.replace(/\n\thydrate\([\s\S]*?\n\t\}(?=\n)/u, '');
          if (split === code) throw new Error(`${id} has no hydrate`);
          removed += 1;
          return { code: split, map: null };
        },
      },
    ],
  });
  const { output } = await build.generate({ format: 'esm', minify: true });
  await build.close();
  if (isSplit && removed !== 4) throw new Error(`${removed} parts changed`);
  return brotliCompressSync(output[0].code).length;
}

for (const [name, generated] of ROWS) {
  const whole = await weigh(generated, false);
  const split = await weigh(generated, true);
  console.log(`mount, ${name.padEnd(24)} ${whole} bytes, without hydrate ${split}, difference ${whole - split}`);
}
