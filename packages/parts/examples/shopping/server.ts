import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { rolldown } from 'rolldown';
import { createPage, type Actions, type State } from './page.ts';
import { renderToString } from '@opastinjs/parts';

// Serves the page, and its script late, so that there is time to type before it.

const PORT = Number(process.env['PORT'] ?? 8017);
const SCRIPT_DELAY = 4000;

const STATE: State = {
  draft: '',
  items: [
    { id: 1, name: 'Milk', count: 2, isBought: false },
    { id: 2, name: 'Bread & butter', count: 1, isBought: false },
    { id: 3, name: 'Coffee', count: 1, isBought: true },
  ],
  message: null,
};

const nothing = () => {};

/** The server runs no `setup`, so no action ever runs here. */
const NO_ACTIONS: Actions = {
  addOne: () => 0,
  toggle: nothing,
  remove: nothing,
  edit: nothing,
  add: nothing,
  reverse: nothing,
  putBack: nothing,
};

async function bundle(): Promise<string> {
  const build = await rolldown({
    input: fileURLToPath(new URL('browser.ts', import.meta.url)),
  });
  const { output } = await build.generate({ format: 'esm' });
  await build.close();
  return output[0].code;
}

/**
 * HTML that isn't what the template gives: an attribute of the first row, and an element
 * of the second one.
 */
const makeDifferent = (html: string) =>
  html
    .replace('class="item many"', 'class="item old"')
    .replace('<b>1</b>', '<i>1</i>');

function createDocument(isDifferent: boolean): string {
  const html = renderToString(createPage(STATE, NO_ACTIONS));

  return `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<title>Shopping</title>
<style>body { font: 1rem system-ui; margin: 2rem; } .many { font-weight: bold; }</style>
<p id="loading">The script comes in ${SCRIPT_DELAY / 1000} seconds. Type something before.</p>
<div id="app">${isDifferent ? makeDifferent(html) : html}</div>
<h2>What hydration has told the page</h2>
<ul id="differences"></ul>
<p><a href="/">HTML that matches</a> · <a href="/?different">HTML that differs</a></p>
<script id="state" type="application/json">${JSON.stringify(STATE).replaceAll('<', String.raw`\u003c`)}</script>
<script type="module" src="/browser.js"></script>
</html>`;
}

const script = await bundle();

createServer((request, response) => {
  if (request.url === '/browser.js') {
    setTimeout(() => {
      response.writeHead(200, { 'content-type': 'text/javascript' });
      response.end(script);
    }, SCRIPT_DELAY);
  } else {
    response.writeHead(200, { 'content-type': 'text/html' });
    response.end(createDocument(request.url === '/?different'));
  }
}).listen(PORT, () => {
  // oxlint-disable-next-line no-console -- the user opens it
  console.log(`http://localhost:${PORT}/\nhttp://localhost:${PORT}/?different`);
});
