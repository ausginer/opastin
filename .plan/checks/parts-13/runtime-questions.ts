// What a place in `title` and `textarea` holds, and how often `runtime` runs a source.
import { hydrate, mount, renderToString } from 'runtime/index.ts'; import * as g0 from 'runtime/generated.ts'; import { signal } from 'runtime/signals.ts';
import { html, content, create, hydrate as attach, renderToString as str } from '@opastinjs/parts';
const g: any = g0; const host = (h = '') => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d; };
export function main() { const out: any = {};
  window.addEventListener('error', (e) => { e.preventDefault(); });
  for (const [n, t] of Object.entries({ title: (v: any) => html`<div><title>${content(v)}</title></div>`, titleAround: (v: any) => html`<div><title>a${content(v)}b</title></div>`, textarea: (v: any) => html`<textarea>${content(v)}</textarea>`, two: (v: any) => html`<textarea>${content(v)}${content(v)}</textarea>`, svgTitle: (v: any) => html`<svg><title>${content(v)}</title></svg>` })) {
    const r: string[] = []; for (const v of ['x<y', '', '\nz']) { const c = create(t(v)); const h = host(str(t(v))); const d: string[] = []; const k = attach(h, t(v), (x: any) => d.push(x.kind)); const same = h.textContent === c.root!.textContent; c.write(t('w')); k.write(t('w')); r.push([same, d.length, h.textContent, c.root!.textContent].join('/')); } out[n] = r; }
  const runs: Record<string, number> = {}; const hit = (k: string) => { runs[k] = (runs[k] ?? 0) + 1; };
  const items = signal([{ id: 1, t: 'a' }, { id: 2, t: 'b' }]);
  const Row = { init: (p: any) => { hit('init ' + p.item.id); return {}; }, view: (b: any, p: any) => g.html`<li>${g.content(b, () => { hit('text ' + p.item.value.id); return p.item.value.t; })}<i></i></li>`, runtime: () => { hit('runtime'); } };
  const Page = { view: (b: any) => g.html`<ul>${g.list(b, () => items.value, (i: any) => i.id, (i: any) => g.instance(Row, { item: () => i.value }))}</ul>` };
  const take = (name: string) => { out[name] = { ...runs }; for (const k of Object.keys(runs)) delete runs[k]; };
  const good = '<ul><li>a<i></i></li><li>b<i></i></li></ul>';
  let h = host(good), end = hydrate(Page as any, {}, h); take('hydrate, the same'); items.value = [items.value[1]!, items.value[0]!]; take('two rows change places'); items.value = [...items.value, { id: 3, t: 'c' }]; take('a third row'); out.html = h.innerHTML; end();
  items.value = [{ id: 1, t: 'a' }, { id: 2, t: 'b' }];
  h = host(good.replace('b<i></i>', 'b<b></b>')); end = hydrate(Page as any, {}, h); take('hydrate, a row is made again'); end();
  h = host('<ul></ul><p></p>'); end = hydrate(Page as any, {}, h); take('hydrate, the host is made again'); out.html2 = h.innerHTML; end(); return out; }
