import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { describe, expect, it } from 'vitest';

const source = (name: string) =>
  fileURLToPath(new URL(`../src/${name}.ts`, import.meta.url));
const build = (name: string) => new URL(`../${name}.js`, import.meta.url).href;

function runInNode(script: string): Promise<string> {
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      ['--input-type=module', '--eval', script],
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr, { cause: error }));
        } else {
          resolve(stdout);
        }
      },
    );
  });
}

/** The code that a consumer's bundle has beside the signal engine. */
async function bundle(code: string): Promise<string> {
  const consumer = await rolldown({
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
  const { output } = await consumer.generate({ format: 'esm' });
  await consumer.close();
  return output[0].code;
}

const exportFrom = (module: string, ...names: readonly string[]) =>
  `export { ${names.join(', ')} } from ${JSON.stringify(source(module))};`;

describe('the built package', () => {
  it('should load and render a string in Node without a DOM', async () => {
    const script = `
      const { hydrate, mount, renderToString, stringifyProps } = await import(${JSON.stringify(build('index'))});
      const { renderComponent } = await import(${JSON.stringify(build('generated'))});
      const template = { chunks: ['<b>', '</b>'], holes: [{ kind: 'content' }] };
      const child = { init: ({ name }) => ({ name }), view: (_, { name }) => ({ template, values: [name] }) };
      const page = { view: (props, _, use) => ({ template, values: [renderComponent(child, props, use)] }) };
      console.log(typeof document, typeof hydrate, typeof mount, renderToString(page, { name: '<' }), stringifyProps({ a: '</script>' }));
    `;
    expect(await runInNode(script)).toBe(
      `undefined function function <b><b>&lt;</b></b> {"a":"${String.fromCodePoint(0x5c)}u003c/script>"}\n`,
    );
  });

  it('should name component when a module that was not compiled is linked', async () => {
    await expect(
      runInNode(`import { component } from ${JSON.stringify(build('index'))};`),
    ).rejects.toThrow("does not provide an export named 'component'");
  });
});

describe('a bundle', () => {
  it('should have no hydration when it only mounts', async () => {
    const code = await bundle(exportFrom('index', 'mount'));
    expect(code).toContain('FreshNodes');
    expect(code).not.toMatch(/Mismatch|ServerCursor|ServerNodes|&lt;/u);
  });

  it('should have no hydration walk when it mounts a view with every kind of hole', async () => {
    const code = await bundle(
      exportFrom('index', 'mount') +
        exportFrom(
          'generated',
          'attribute',
          'content',
          'instance',
          'list',
          'property',
        ),
    );
    expect(code).toContain('ListPart');
    expect(code).not.toMatch(/ServerCursor|ServerNodes|&lt;/u);
  });

  it('should have no browser code when it only renders a string', async () => {
    const code = await bundle(
      exportFrom('index', 'renderToString', 'stringifyProps') +
        exportFrom('generated', 'renderComponent'),
    );
    expect(code).toContain('&lt;');
    expect(code).not.toMatch(/document|effect|class /u);
  });
});
