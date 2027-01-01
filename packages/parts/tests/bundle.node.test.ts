import { execFile } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { describe, expect, it } from 'vitest';

const ENTRY = fileURLToPath(new URL('../src/index.ts', import.meta.url));
const BUILD = new URL('../index.js', import.meta.url).href;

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

/** The code that a consumer's bundle has when it uses only these exports. */
async function bundle(...names: readonly string[]): Promise<string> {
  const build = await rolldown({
    input: 'consumer',
    plugins: [
      {
        name: 'consumer',
        resolveId(id) {
          return id === 'consumer' ? id : null;
        },
        load(id) {
          return id === 'consumer'
            ? `export { ${names.join(', ')} } from ${JSON.stringify(ENTRY)};`
            : null;
        },
      },
    ],
  });
  const { output } = await build.generate({ format: 'esm' });
  await build.close();
  return output[0].code;
}

describe('the built entry', () => {
  it('should load and render a string in Node without a DOM', async () => {
    const script = `
      const { renderToString } = await import(${JSON.stringify(BUILD)});
      const template = { chunks: ['<b>', '</b>'], holes: [{ kind: 'content' }] };
      console.log(typeof document, renderToString({ template, values: ['<'] }));
    `;
    expect(await runInNode(script)).toBe('undefined <b>&lt;</b>\n');
  });
});

describe('a bundle', () => {
  it('should have no browser code when it only renders a string', async () => {
    const code = await bundle('renderToString');
    expect(code).toContain('&lt;');
    expect(code).not.toMatch(/document|WeakMap|Node\b|class /u);
  });

  it('should have no escaping code when it only attaches', async () => {
    const code = await bundle(
      'ServerCursor',
      'ServerNodes',
      'AttributePart',
      'PropertyPart',
      'ContentPart',
      'ListPart',
    );
    expect(code).toContain('ServerNodes');
    expect(code).not.toMatch(/&lt;|importNode/u);
  });
});
