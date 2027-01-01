// What real mx-* elements do to the contract of repo:RD-6: upgrade, host attributes, live values, empty places in a slot,
// declarative shadow roots, and moved rows.
// MX=<a built checkout of ausginer/material-x> PROTO=<prototype/holes of proto/pure-view-1> node mx-elements.mjs
import { createRequire } from 'node:module';
import { createServer } from 'node:http';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { MX, PROTO } = process.env;
const { rolldown } = await import(MX + '/node_modules/rolldown/dist/index.mjs');
const pw = createRequire(MX + '/package.json')('playwright');
const dir = await mkdtemp(join(tmpdir(), 'mx-probe-'));
await writeFile(join(dir, 'signals.js'), 'export const signal = 0, computed = 0, effect = 0, batch = 0; export class Signal {}');
const modules = ['text-field/text-field', 'text-field/multiline-text-field', 'checkbox/checkbox', 'switch/switch', 'slider/slider', 'select/select', 'select/option', 'chip/chip-set', 'chip/input-chip', 'chip/filter-chip', 'list/list', 'list/list-item', 'list/list-button-item', 'button/button', 'button/icon-button', 'menu/menu', 'menu/menu-item', 'card/card', 'tabs/tabs', 'tabs/tab'];
const bundle = async (name, code) => {
  const input = join(dir, name + '-entry.js');
  await writeFile(input, code);
  const b = await rolldown({ input, platform: 'browser', resolve: { alias: { '@preact/signals-core': join(dir, 'signals.js') } } });
  return (await b.generate({ format: 'iife', name })).output[0].code;
};
const mx = await bundle('mx', modules.map((m) => 'import ' + JSON.stringify(MX + '/packages/material-x/' + m + '.js') + ';').join('\n'));
const proto = await bundle('proto', 'export * from ' + JSON.stringify(PROTO + '/parts/dom.js') + ';');

const sample = '<mx-text-field value="fin"><span slot="label">Word</span></mx-text-field><mx-multiline-text-field value="a"></mx-multiline-text-field><mx-checkbox checked aria-label="a"></mx-checkbox><mx-switch></mx-switch><mx-slider value="3"></mx-slider>'
  + '<mx-select><mx-option value="1">One</mx-option></mx-select><mx-chip-set><mx-input-chip removelabel="Remove a">a</mx-input-chip><mx-filter-chip selected>b</mx-filter-chip></mx-chip-set>'
  + '<mx-list><mx-list-item>x<span slot="support">y</span></mx-list-item><mx-list-button-item>z</mx-list-button-item></mx-list><mx-button>ok</mx-button><mx-icon-button aria-label="i">i</mx-icon-button>'
  + '<mx-menu><mx-menu-item>m</mx-menu-item></mx-menu><mx-card>c</mx-card><mx-tabs><mx-tab selected>1</mx-tab><mx-tab>2</mx-tab></mx-tabs>';
const pages = {
  '/': '<!doctype html><meta charset=utf-8><body>',
  '/dsd': '<!doctype html><meta charset=utf-8><body><x-dsd><template shadowrootmode="open"><slot></slot></template>text<b></b></x-dsd>',
};
const srv = createServer((q, r) => { r.writeHead(200, { 'content-type': 'text/html; charset=utf-8' }); r.end(pages[q.url] ?? ''); }).listen(0);
await new Promise((r) => srv.on('listening', r));
const url = 'http://localhost:' + srv.address().port;

for (const e of ['chromium', 'firefox', 'webkit']) {
  const b = await pw[e].launch(e === 'chromium' ? { channel: 'chromium' } : {});
  const open = async (path) => { const p = await b.newPage(); p.on('pageerror', (x) => console.log('   PAGEERROR', x.message)); await p.goto(url + path); await p.addScriptTag({ content: proto }); return p; };
  console.log(e, b.version());
  const show = (k, v) => console.log('  ', k.padEnd(24), JSON.stringify(v));

  // Which elements change their own light DOM when they are upgraded and connected.
  let p = await open('/');
  await p.evaluate((html) => { document.body.innerHTML = '<div id=h>' + html + '</div>'; }, sample);
  await p.addScriptTag({ content: mx });
  await p.waitForTimeout(300);
  show('changes by themselves', await p.evaluate((html) => {
    const t = document.createElement('template'); t.innerHTML = html;
    const a = [...t.content.querySelectorAll('*')], c = [...document.querySelectorAll('#h *')], out = { sameElements: a.length === c.length, attributes: [], children: [], notDefined: [] };
    c.forEach((el, i) => {
      for (const n of el.getAttributeNames()) if (a[i].getAttribute(n) !== el.getAttribute(n)) out.attributes.push(el.localName + ' ' + n + '=' + el.getAttribute(n));
      for (const n of a[i].getAttributeNames()) if (!el.hasAttribute(n)) out.attributes.push(el.localName + ' -' + n);
      if (el.childNodes.length !== a[i].childNodes.length) out.children.push(el.localName);
      if (el.localName.includes('-') && !customElements.get(el.localName)) out.notDefined.push(el.localName);
    });
    return out;
  }, sample));

  // A property written to a clone before it is in the page.
  show('clone, then write', await p.evaluate(() => {
    const t = document.createElement('template'); t.innerHTML = '<mx-text-field></mx-text-field>';
    const out = {};
    for (const [n, f] of [['cloneNode', () => t.content.firstChild.cloneNode(true)], ['importNode', () => document.importNode(t.content.firstChild, true)]]) {
      const el = f(); el.value = 'abc'; document.body.append(el);
      out[n] = { ownProperty: Object.hasOwn(el, 'value'), fieldShows: el.shadowRoot.querySelector('input').value };
    }
    return out;
  }));

  // The prototype's live property on a field that the server wrote.
  show('hydrated value', await p.evaluate(() => {
    const field = (html) => { const d = document.createElement('div'); d.innerHTML = html; document.body.append(d); return d.firstChild; };
    const differs = (el, v) => new proto.PropertyPart(el, 'value', true).adopt(v);
    const same = field('<mx-text-field value="fin"></mx-text-field>'), none = field('<mx-text-field></mx-text-field>'), typed = field('<mx-text-field value="fin"></mx-text-field>');
    const input = typed.shadowRoot.querySelector('input'); input.value = 'finl'; input.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    const out = { sameDiffers: differs(same, 'fin'), emptyDiffers: differs(none, ''), emptyReads: none.value, typedDiffers: differs(typed, 'fin'), typedKept: typed.value };
    const clean = field('<mx-text-field value="a"></mx-text-field>'), written = field('<mx-text-field value="a"></mx-text-field>');
    written.value = 'a'; clean.setAttribute('value', 'b'); written.setAttribute('value', 'b');
    out.attributeFollowedWithoutWrite = clean.value; out.attributeFollowedAfterAnEqualWrite = written.value;
    return out;
  }));

  // A controlled element: a click changes nothing by itself.
  show('click on mx-checkbox', await p.evaluate(() => {
    const d = document.createElement('div'); d.innerHTML = '<mx-checkbox aria-label="a"></mx-checkbox>'; document.body.append(d);
    const el = d.firstChild, seen = []; d.addEventListener('input', () => seen.push('input')); d.addEventListener('change', () => seen.push('change'));
    el.click(); const after = el.checked; el.checked = true;
    return { events: seen, checkedAfterClick: after, attributeAfterWrite: el.getAttribute('checked') };
  }));

  // An empty place inside a custom element: an empty text node against a comment.
  show('empty place in a slot', await p.evaluate(async () => {
    if (!customElements.get('x-fall')) customElements.define('x-fall', class extends HTMLElement { constructor() { super(); this.attachShadow({ mode: 'open' }).innerHTML = '<slot><span>fallback</span></slot>'; } });
    const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    const out = {};
    for (const [n, make] of [['nothing', () => null], ['text', () => document.createTextNode('')], ['comment', () => document.createComment('')]]) {
      const el = document.createElement('x-fall'), item = document.createElement('mx-list-item'), node = make();
      const s = document.createElement('span'); s.slot = 'support'; s.textContent = 'support'; item.append(s);
      if (node) { el.append(node); item.append(node.cloneNode()); }
      document.body.append(el, item); await frame();
      const slot = item.shadowRoot.querySelector('slot:not([name])');
      out[n] = { fallbackShown: el.shadowRoot.querySelector('span').getBoundingClientRect().width > 0, assigned: slot.assignedNodes().length, mxSeesContent: item.matches(':state(has-default)'), empty: el.matches(':empty') };
    }
    return out;
  }));

  // A row that moves.
  show('moved row', await p.evaluate(() => {
    const d = document.createElement('div'); d.innerHTML = '<p><mx-text-field></mx-text-field></p><p><mx-text-field></mx-text-field></p>'; document.body.append(d);
    const [a, c] = d.children, f = a.firstChild; f.focus(); const i = f.shadowRoot.querySelector('input'); i.value = 'typed'; i.dispatchEvent(new InputEvent('input', { bubbles: true, composed: true }));
    const before = document.activeElement === f; d.insertBefore(a, null);
    const out = { focusBefore: before, valueAfter: f.value, focusAfter: document.activeElement === f };
    f.focus(); d.insertBefore(c, null); out.focusWhenTheOtherRowMoves = document.activeElement === f;
    return out;
  }));
  await p.close();

  p = await open('/dsd');
  show('declarative shadow root', await p.evaluate(() => {
    const el = document.querySelector('x-dsd'), names = (n) => [...n.childNodes].map((x) => x.nodeName), t = document.createElement('template');
    t.innerHTML = '<x-dsd><template shadowrootmode="open"><slot></slot></template>text<b></b></x-dsd>';
    return { inThePage: names(el), hasRoot: !!el.shadowRoot, inATemplate: names(t.content.firstChild) };
  }));
  await b.close();
}
srv.close();
