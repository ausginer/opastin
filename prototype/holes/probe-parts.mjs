import { createRequire } from 'node:module';
const pw = createRequire('/workspaces/material-x/package.json')('playwright');
const b = await pw.chromium.launch(), p = await b.newPage();
await p.setContent('<!doctype html><body>');
const r = await p.evaluate(() => {
  const T = document.createElement('template');
  T.innerHTML = `
  <main>
    <label ref="text1">
      {{text1}}
      <input type="search" value={{attr1}} />
    </label>
    <p role="status">
      {{text2}} {{text3}}
    </p>
    <ul>
      {{children1}}
    </ul>
    <ul aria-label={{attr2}}>
      {{children2}}
    </ul>
  </main>
`;
  const root = T.content.firstElementChild ?? T.content;
  const isAttr = (n) => n instanceof Attr && n.value.startsWith('{{') && n.value.endsWith('}}');
  const isText = (n) => n instanceof Text && n.data.startsWith('{{') && n.data.endsWith('}}');
  const w = document.createTreeWalker(T.content, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ATTRIBUTE, (n) => (isAttr(n) || isText(n) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP));
  const found = [];
  while (w.nextNode()) found.push(w.currentNode.nodeName + ' ' + JSON.stringify(w.currentNode.nodeValue));
  const texts = [];
  const w2 = document.createTreeWalker(T.content, NodeFilter.SHOW_TEXT);
  while (w2.nextNode()) if (w2.currentNode.data.includes('{{')) texts.push(JSON.stringify(w2.currentNode.data));
  const input = T.content.querySelector('input');
  // attribute vs property after the user typed
  const live = document.createElement('input'); document.body.append(live);
  live.setAttribute('value', 'fi'); live.value = 'finl'; live.setAttribute('value', 'land');
  return { found, textsWithMustaches: texts, inputValueAttr: input.getAttribute('value'), afterTyping: { attr: live.getAttribute('value'), shown: live.value } };
});
console.log(JSON.stringify(r, null, 1)); await b.close();
