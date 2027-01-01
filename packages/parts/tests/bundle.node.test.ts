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

/** The code that a consumer's bundle has for a module. */
async function bundle(code: string): Promise<string> {
  const build = await rolldown({
    input: 'consumer',
    plugins: [
      {
        name: 'consumer',
        resolveId(id) {
          return id === 'consumer' ? id : null;
        },
        load(id) {
          return id === 'consumer' ? code : null;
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
      const { content, html, renderToString } = await import(${JSON.stringify(BUILD)});
      console.log(typeof document, renderToString(html\`<b>\${content('<')}</b>\`));
    `;
    expect(await runInNode(script)).toBe('undefined <b>&lt;</b>\n');
  });
});

const from = JSON.stringify(ENTRY);

describe('a bundle', () => {
  it('should have only the classes that its templates name', async () => {
    const code = await bundle(`
      import { content, create, html } from ${from};
      export const show = (text) => create(html\`<p>\${content(text)}</p>\`);
    `);
    expect(code).toContain('ContentPart = class');
    expect(code).not.toMatch(
      /(?:AttributePart|PropertyPart|ListPart|Mismatch) = class|"&lt;"/u,
    );
  });

  it('should have the comparison when it hydrates', async () => {
    const code = await bundle(`
      import { content, html, hydrate } from ${from};
      export const show = (host, text) => hydrate(host, html\`<p>\${content(text)}</p>\`);
    `);
    expect(code).toContain('Mismatch');
    expect(code).not.toMatch(
      /(?:AttributePart|PropertyPart|ListPart) = class|"&lt;"/u,
    );
  });

  it('should have nothing of a template that nothing uses', async () => {
    const code = await bundle(`
      import { content, html, list, renderToString } from ${from};
      const unused = (rows) => html\`<ul>\${list(rows)}</ul>\`;
      export const show = (text) => renderToString(html\`<p>\${content(text)}</p>\`);
    `);
    expect(code).toContain('ContentPart = class');
    expect(code).not.toMatch(/<ul>|(?:ListPart|Mismatch) = class/u);
  });

  it('should have no browser code when it only takes the string', async () => {
    const code = await bundle(`export { renderToString } from ${from};`);
    expect(code).toContain('&lt;');
    expect(code).not.toMatch(
      /document\.|WeakMap|instanceof Node|Part = class/u,
    );
  });
});
