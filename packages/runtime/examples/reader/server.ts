import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { renderToString, stringifyProps } from '../../src/index.ts';
import {
  createReader,
  TEXT,
  type ReaderProps,
} from '../../tests/support/reader.ts';

// Serves the reader, and its script late, so that there is time to type before it.

const PORT = Number(process.env['PORT'] ?? 8018);
const SCRIPT_DELAY = 4000;
const PROPS: ReaderProps = { text: TEXT, query: 'huomenta' };
const ACTIONS = [
  'next',
  'reverse',
  'translate',
  'notes',
  'failed',
  'subtitles',
  'end',
];

async function bundle(): Promise<string> {
  const build = await rolldown({
    input: fileURLToPath(new URL('browser.ts', import.meta.url)),
  });
  const { output } = await build.generate({ format: 'esm' });
  await build.close();
  return output[0].code;
}

const script = await bundle();
const page = `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Reader</title>
<style>body { font: 1rem system-ui; margin: 2rem; } [aria-current] { font-weight: bold; }</style>
<p id="loading">The script comes in ${SCRIPT_DELAY / 1000} seconds. Type something before.</p>
<div id="app">${renderToString(createReader().server, PROPS)}</div>
<p>${ACTIONS.map((name) => `<button type="button" name="${name}">${name}</button>`).join(' ')}</p>
<script id="props" type="application/json">${stringifyProps(PROPS)}</script>
<script type="module" src="/browser.js"></script>
</html>`;

createServer((request, response) => {
  if (request.url === '/browser.js') {
    setTimeout(() => {
      response.writeHead(200, { 'content-type': 'text/javascript' });
      response.end(script);
    }, SCRIPT_DELAY);
  } else {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end(page);
  }
}).listen(PORT, () => {
  // oxlint-disable-next-line no-console -- the user opens it
  console.log(`http://localhost:${PORT}/`);
});
