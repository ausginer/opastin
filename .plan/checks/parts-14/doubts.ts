// What the experiment does where the agreed points leave a question. Run by run.mjs.
import { attribute, content, create, field, html, hydrate, keyed, list, renderToString, setup, type Part } from '@opastinjs/parts';
const out: Record<string, unknown> = {};
const host = (h = '') => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d; };
const attempt = (name: string, f: () => unknown) => { try { out[name] = f(); } catch (e) { out[name] = 'THROWS ' + String(e); } document.body.replaceChildren(); };
class W extends HTMLElement { static observedAttributes = ['state']; static run: (() => void) | null = null; attributeChangedCallback() { const r = W.run; W.run = null; r?.(); } }
customElements.define('w-el', W);
export function main() {
  const errors: string[] = []; window.addEventListener('error', (e) => { errors.push(e.message); e.preventDefault(); });
  const row = (id: number, name: string) => keyed(id, html`<li><b>${content(name)}</b><input${field('value', '')}></li>`);
  const kinds = (h: Element, page: any) => { const d: string[] = []; hydrate(h, page, (x) => { d.push(x.kind); }); return d; };
  attempt('key 1: a text outside the keyed rows differs', () => {
    const page = (date: string) => html`<main><p>${content(date)}</p><ul>${list([row(1, 'a')])}</ul></main>`;
    const h = host(renderToString(page('mon'))); h.querySelector('input')!.value = 'typed'; const d = kinds(h, page('tue')); return [h.querySelector('input')!.value, d]; });
  attempt('key 2: a keyed form, and a text in a keyed row inside it differs', () => {
    const page = (tag: string) => html`<main>${content(keyed('ann', html`<form><input${field('value', '')}><ul>${list([keyed(1, html`<li>${content(tag)}</li>`)])}</ul></form>`))}</main>`;
    const h = host(renderToString(page('old'))); h.querySelector('input')!.value = 'typed'; const d = kinds(h, page('new')); return [h.querySelector('input')!.value, d]; });
  // A listener of the page that hears the field lose its focus, as Chromium tells it when the element is removed.
  const onBlur = (run: () => void) => { const heard: string[] = []; const stop = new AbortController(); document.addEventListener('blur', () => { stop.abort(); heard.push('blur'); run(); }, { capture: true, signal: stop.signal }); return () => { stop.abort(); return heard.length; }; };
  attempt('queue 1: hydrate replaces a row, and the blur of the old one writes the list', () => {
    let rows: Part<any>; const item = (id: number, x: unknown) => keyed(id, html`<li><input>${content(x as any)}</li>`);
    const page = (x: unknown) => setup(html`<ul>${list([item(1, x), item(2, null)])}</ul>`, ({ parts }) => { rows = parts[0]; });
    const h = host(renderToString(page(null))); h.querySelector('input')!.focus(); const heard = onBlur(() => { rows.write([item(2, null)]); });
    hydrate(h, page(html`<i></i>`)); const n = heard(); const after = h.querySelectorAll('li').length; rows!.write([]); return { blurs: n, 'rows after hydrate': after, 'rows after an empty list': h.querySelectorAll('li').length }; });
  attempt('queue 2: insert moves several roots, and a blur writes the list among them', () => {
    const item = (id: number) => keyed(id, html`<input>`); const g = create(html`<h1></h1>${list([item(1), item(2)])}<hr>`); const a = host(), b = host(); g.insert(a); a.querySelector('input')!.focus();
    const heard = onBlur(() => { g.parts[0].write([]); }); g.insert(b); return { blurs: heard(), from: a.innerHTML, to: b.innerHTML }; });
  attempt('queue 3: setup of a new row writes its own part, and reads the element', () => {
    const seen: string[] = []; const item = (id: number) => keyed(id, setup(html`<i>${content('first')}</i>`, ({ root, parts }) => { parts[0].write('second'); seen.push(root!.textContent!); }));
    const g = create(html`<p>${list([item(1)])}</p>`); g.parts[0].write([item(1), item(2)]); return [seen, g.root!.textContent]; });
  attempt('own class: the page writes its part while the group writes', () => {
    class Own implements Part<string> { constructor(readonly e: Element) {} write(v: string) { this.e.setAttribute('title', v); } }
    const t = (s: string, x: string) => html`<w-el${attribute('state', s)}${attribute('title', x, Own)}></w-el>`; const g = create(t('1', 'one')); W.run = () => { g.parts[1].write('LAST'); }; g.write(t('2', 'two')); return g.root!.outerHTML; });
  attempt('field: a number, and nobody typed', () => { const t = html`<input${field('value', 3)}>`; return kinds(host(renderToString(t)), t); });
  for (const [name, t] of Object.entries({
    'svg, after an element that ends itself': (x: any) => html`<svg><g><path/>${content(x)}</g></svg>`,
    'svg, whole content': (x: any) => html`<svg><text>${content(x)}</text></svg>`,
    'after br': (x: any) => html`<p><br>${content(x)}</p>`,
    'after param': (x: any) => html`<object><param name="a">${content(x)}</object>`,
    'in a select': (x: any) => html`<select><option>1</option>${content(x && html`<option>2</option>`)}</select>`,
    'in a table': (x: any) => html`<table>${content(x && html`<thead></thead>`)}<tbody></tbody></table>`,
    'in a colgroup': (x: any) => html`<table><colgroup><col>${content(x && html`<col>`)}</colgroup></table>`,
    'after a static comment': (x: any) => html`<p><!--a-->${content(x)}<!--b--></p>`,
    'title, beside text': (x: any) => html`<title>${content(x)} a</title>`,
    'svg title, beside text': (x: any) => html`<svg><title>${content(x)} a</title></svg>`,
  })) for (const x of ['', 'text']) attempt('string and DOM: ' + name + ', ' + JSON.stringify(x), () => { const s = renderToString(t(x)); const h = host(s); const fresh = create(t(x)).root!.outerHTML; const same = h.innerHTML === fresh; let d: unknown = []; try { d = kinds(h, t(x)); } catch (e) { d = String(e); } return same && Array.isArray(d) && d.length === 0 ? 'same' : [s, fresh, d]; });
  out.errors = errors;
  return out;
}
