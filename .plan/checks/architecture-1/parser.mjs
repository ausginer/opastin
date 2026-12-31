// What the HTML parser does to a server's text, and which cases the prototype's hydration accepts.
// REPO=<a checkout with node_modules> PROTO=<prototype/holes of proto/pure-view-1> node parser.mjs
import { createRequire } from 'node:module';
import http from 'node:http';
const { REPO, PROTO } = process.env;
const pw = createRequire(REPO + '/package.json')('playwright');
const { rolldown } = await import(REPO + '/node_modules/rolldown/dist/index.mjs');
const bundle = async (input) => { const b = await rolldown({ input, platform: 'browser' }); const { output } = await b.generate({ format: 'iife', name: 'proto' }); return output[0].code; };
const dom = await bundle(PROTO + '/parts/dom.js');
const long = 'x'.repeat(200000), CR = String.fromCharCode(13), LF = String.fromCharCode(10), NUL = String.fromCharCode(0);
const cases = {
  crlfRaw: ['p', 'a' + CR + LF + 'b', 'a' + CR + LF + 'b'],
  crlfRef: ['p', 'a&#13;' + LF + 'b', 'a' + CR + LF + 'b'],
  crRef: ['p', 'a&#13;b', 'a' + CR + 'b'],
  pre: ['pre', LF + 'b', LF + 'b'],
  preDoubled: ['pre', LF + LF + 'b', LF + 'b'],
  textarea: ['textarea', LF + 'b', LF + 'b'],
  textareaDoubled: ['textarea', LF + LF + 'b', LF + 'b'],
  textareaEscaped: ['textarea', '&lt;/textarea>&amp;', '</textarea>&'],
  nul: ['p', 'a' + NUL + 'b', 'a' + NUL + 'b'],
  nulRef: ['p', 'a&#0;b', 'a' + NUL + 'b'],
  long: ['p', long, long],
  styleEscaped: ['style', 'a&lt;b', 'a<b'],
};
const body = Object.entries(cases).map(([k, [t, h]]) => '<' + t + ' id=' + k + '>' + h + '</' + t + '>').join('')
 + '<input id=attr data-raw="a' + CR + LF + 'b" data-ref="a&#13;' + LF + 'b" value="a&#13;b">';
const srv = http.createServer((q, r) => {
  r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
  if (q.url === '/slow') { r.write('<!doctype html><body><p id=slow>' + 'a'.repeat(5000)); setTimeout(() => { r.write('b'.repeat(5000)); setTimeout(() => r.end('c</p>'), 150); }, 150); return; }
  r.end('<!doctype html><body>' + body);
}).listen(0);
await new Promise((r) => srv.on('listening', r));
const url = 'http://localhost:' + srv.address().port;
for (const e of ['chromium', 'firefox', 'webkit']) {
  const b = await pw[e].launch(e === 'chromium' ? { channel: 'chromium' } : {}), p = await b.newPage();
  await p.goto(url + '/');
  await p.addScriptTag({ content: dom });
  const res = await p.evaluate(({ cases, body }) => {
    const out = {};
    const read = (root, via) => {
      for (const k in cases) {
        const el = root.querySelector('#' + k), v = cases[k][2], sizes = [...el.childNodes].map((n) => (n.nodeType === 3 ? n.data.length : n.nodeName));
        out[via + k] = (el.textContent === v ? 'equal' : 'DIFFERS ' + JSON.stringify(el.textContent.slice(0, 12))) + (sizes.length !== 1 ? ' nodes ' + sizes.join(',') : '');
      }
      const a = root.querySelector('#attr');
      out[via + 'attr'] = JSON.stringify([a.dataset.raw, a.dataset.ref, a.getAttribute('value'), a.value]);
    };
    read(document, 'page.');
    const d = document.createElement('div'); d.innerHTML = body; read(d, 'inner.');
    const adopt = {};
    for (const k in cases) for (const [n, make] of [['child', (el) => new proto.ChildNodePart({ parent: el, next: el.firstChild })], ['only', (el) => new proto.NodePart(el)]]) {
      const el = document.querySelector('#' + k).cloneNode(true);
      try { make(el).adopt(cases[k][2]); adopt[k + '.' + n] = 'ok ' + (n === 'child' ? el.childNodes.length : ''); } catch (x) { adopt[k + '.' + n] = 'mismatch'; }
    }
    return { out, adopt };
  }, { cases, body });
  await p.goto(url + '/slow');
  const slow = await p.evaluate(() => [...document.querySelector('#slow').childNodes].map((n) => n.data.length));
  console.log(e, b.version());
  for (const k in res.out) if (k.startsWith('page.')) { const s = k.slice(5); console.log('  ', s.padEnd(18), res.out[k].padEnd(40), 'innerHTML ' + (res.out['inner.' + s] === res.out[k] ? 'same' : res.out['inner.' + s]).padEnd(8), '| prototype child:', res.adopt[s + '.child'], '| only:', res.adopt[s + '.only']); }
  console.log('   text that arrives in three chunks, nodes', slow);
  const ce = await p.evaluate(() => {
    customElements.define('x-a', class extends HTMLElement { set v(x) { this.got = x; } get v() { return this.got; } });
    const t = document.createElement('template'); t.innerHTML = '<div><x-a></x-a></div>';
    const r = {}, root = t.content.firstElementChild;
    for (const [n, f] of [['cloneNode', () => root.cloneNode(true)], ['importNode', () => document.importNode(root, true)]]) {
      const c = f(), x = c.firstChild; x.v = 5; document.body.append(c); r[n] = { shadowed: Object.hasOwn(x, 'v'), setterSaw: x.got ?? null };
    }
    const late = document.createElement('template'); late.innerHTML = '<x-late></x-late>';
    const l = document.importNode(late.content.firstElementChild, true); l.v = 1; document.body.append(l);
    customElements.define('x-late', class extends HTMLElement { set v(x) { this.got = x; } });
    r.definedLater = { shadowed: Object.hasOwn(l, 'v'), setterSaw: l.got ?? null };
    const s = document.createElement('template'); s.innerHTML = '<circle></circle>'; r.svgRowNamespace = s.content.firstChild.namespaceURI;
    const tb = document.createElement('div'); tb.innerHTML = '<table><tr><td>x</td></tr></table>'; r.table = tb.innerHTML;
    r.moveBefore = typeof Element.prototype.moveBefore;
    return r;
  });
  console.log('  ', JSON.stringify(ce));
  const sp = await p.evaluate(() => {
    const t = document.createElement('template');
    t.innerHTML = '<tr class=a><td class="col-md-1"></td><td class="col-md-4"><a></a></td><td class="col-md-1"><a><span class="g" aria-hidden="true"></span></a></td><td class="col-md-6"></td></tr>';
    const root = t.content.firstElementChild, m = {};
    const med = (f) => { const s = []; for (let i = 0; i < 25; i++) { const host = document.createElement('div'), a = performance.now(); for (let j = 0; j < 10000; j++) { host.append(f()); } s.push(performance.now() - a); } return +(s.sort((x, y) => x - y)[12] / 10).toFixed(3); };
    for (const r of [1, 2]) { m['clone' + r] = med(() => root.cloneNode(true)); m['import' + r] = med(() => document.importNode(root, true)); }
    return m;
  });
  console.log('   ms per 1000 rows, cloned and appended to an element of the page\'s document', JSON.stringify(sp));
  await b.close();
}
srv.close();
