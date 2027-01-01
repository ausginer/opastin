// What the interface does where the rows don't look. Run by run.mjs.
import { attribute, content, create, element, html, hydrate, keyed, list, property, renderToString, setup, Mismatch, type Part, type Row, type Template } from '@opastinjs/parts';
const out: Record<string, unknown> = {};
const host = (h = '') => { const d = document.createElement('div'); d.innerHTML = h; document.body.append(d); return d; };
const attempt = (name: string, f: () => unknown) => { try { out[name] = f(); } catch (e) { out[name] = 'THROWS ' + String(e); } document.body.replaceChildren(); };
class W extends HTMLElement { static observedAttributes = ['state']; static run: ((e: W) => void) | null = null; attributeChangedCallback() { const r = W.run; W.run = null; r?.(this); } }
customElements.define('w-el', W);
class Thrower extends HTMLElement { n = 0; seen: unknown; set data(v: unknown) { if (v === 'bad' && this.n++ === 0) throw new Error('setter'); this.seen = v; } }
customElements.define('t-el', Thrower);
export function main() {
  attempt('16a group: page writes LATER part during group.write', () => {
    const t = (s: string, x: string) => html`<w-el${attribute('state', s)}>${content(x)}</w-el>`;
    const g = create(t('1', 'one')); W.run = () => { g.parts[1].write('LAST'); }; g.write(t('2', 'two')); return g.root!.outerHTML; });
  attempt('16b list: row 1 writes a part of row 2 during list.write', () => {
    let second: Part<any>;
    const row = (k: number, s: string) => keyed(k, setup(html`<w-el${attribute('state', s)}>${content(s)}</w-el>`, ({ parts }) => { if (k === 2) second = parts[1]; }));
    const g = create(html`<div>${list([row(1, 'a'), row(2, 'a')])}</div>`); W.run = () => { second.write('LAST'); };
    g.parts[0].write([row(1, 'b'), row(2, 'b')]); return g.root!.outerHTML; });
  attempt('16c write to the list part during the group.write around it', () => {
    const t = (s: string, rows: string[]) => html`<w-el${attribute('state', s)}>${list(rows.map((r) => keyed(r, html`<i>${content(r)}</i>`)))}</w-el>`;
    const g = create(t('1', ['a'])); W.run = () => { g.parts[1].write([keyed('LAST', html`<i>${content('LAST')}</i>`)]); }; g.write(t('2', ['a', 'b'])); return g.root!.outerHTML; });
  const form = (id: number, name: string) => keyed(id, html`<form><b>${content(name)}</b><textarea${element<HTMLTextAreaElement>()}>${property('value', '', { text: true, editable: true })}</textarea></form>`);
  attempt('17a place with another key, typed text', () => {
    const page = (id: number, name: string) => html`<main>${content(form(id, name))}</main>`;
    const h = host(renderToString(page(1, 'Ann'))); h.querySelector('textarea')!.value = 'for Ann'; const d: string[] = [];
    hydrate(h, page(2, 'Bob'), (x) => { d.push(x.kind); }); return [h.innerHTML, h.querySelector('textarea')!.value, d]; });
  attempt('17b the same as rows of a list', () => {
    const page = (id: number, name: string) => html`<main>${list([form(id, name)])}</main>`;
    const h = host(renderToString(page(1, 'Ann'))); h.querySelector('textarea')!.value = 'for Ann'; const d: string[] = [];
    hydrate(h, page(2, 'Bob'), (x) => { d.push(x.kind); }); return [h.innerHTML, h.querySelector('textarea')!.value, d]; });
  attempt('17c conditional fields that shift outside a list', () => {
    const field = (label: string) => html`<label><b>${content(label)}</b><input${property('value', '', { attribute: 'value', editable: true })}></label>`;
    const page = (a: boolean, c: boolean) => html`<form>${content(a && field('Coupon'))}${content(field('Phone'))}${content(c && field('Note'))}</form>`;
    const h = host(renderToString(page(true, false))); const f = [...h.querySelectorAll('input')]; f[0]!.value = 'SAVE10'; f[1]!.value = '+358'; const d: string[] = [];
    hydrate(h, page(false, true), (x) => { d.push(x.kind); });
    return [[...h.querySelectorAll('label')].map((l) => l.textContent + '=' + l.querySelector('input')!.value), d]; });
  attempt('same row object after a direct write, list', () => {
    let p: Part<any>; const r = keyed(1, setup(html`<i>${content(3)}</i>`, ({ parts }) => { p = parts[0]; }));
    const g = create(html`<div>${list([r])}</div>`); p!.write(9); g.parts[0].write([r]); const a = g.root!.outerHTML;
    const t = html`<i>${content(3)}</i>`; const k = create(t); k.parts[0].write(9); k.write(t); return [a, 'group.write of the same object: ' + k.root!.outerHTML]; });
  attempt('same template object after a direct write, place', () => {
    let p: Part<any>; const r = setup(html`<i>${content(3)}</i>`, ({ parts }) => { p = parts[0]; });
    const g = create(html`<div>${content(r)}</div>`); p!.write(9); g.parts[0].write(r); return g.root!.outerHTML; });
  attempt('members of a group at run time beside the types', () => {
    const g = create(html`<i>${content(1)}</i>`); const names = (o: object) => { const s = new Set<string>(); for (let x = o; x && x !== Object.prototype; x = Object.getPrototypeOf(x)) for (const k of Reflect.ownKeys(x)) s.add(String(k)); return [...s]; };
    return [names(g), names(g.parts[0])]; });
  attempt('own class for an editable property, model is a number, nothing typed', () => {
    class Num implements Part<number> { static toAttribute(v: number) { return String(v); } constructor(readonly e: Element) {} write(v: number) { if (Number((this.e as HTMLInputElement).value) !== v) (this.e as HTMLInputElement).value = String(v); } }
    const t = html`<input${property('value', 3, { attribute: 'value', editable: true }, Num)}>`; const h = host(renderToString(t)); const d: string[] = []; hydrate(h, t, (x) => { d.push(x.kind); }); return [h.innerHTML, d]; });
  attempt('own class writes after its group has ended', () => {
    class C implements Part<string> { constructor(readonly e: Element) {} write(v: string) { this.e.className = v; } }
    const g = create(html`<i${attribute('class', 'a', C)}></i>`); const r = g.root!; g[Symbol.dispose](); g.parts[0].write('late'); g.write(html`<i${attribute('class', 'b', C)}></i>`); return r.outerHTML; });
  attempt('a setter that throws once, then the same template object again', () => {
    const t = (d: string, x: string) => html`<t-el${property('data', d)}>${content(x)}</t-el>`;
    const g = create(html`<div>${content(t('ok', 'one'))}</div>`); const next = t('bad', 'two'); let e1 = ''; try { g.parts[0].write(next); } catch (e) { e1 = String(e); }
    g.parts[0].write(next); return [e1, g.root!.outerHTML, (g.root!.firstElementChild as Thrower).seen]; });
  attempt('a cleanup that throws at the end of a list', () => {
    const log: number[] = []; const row = (k: number) => keyed(k, setup(html`<i></i>`, () => () => { log.push(k); if (k === 1) throw new Error('cleanup'); }));
    const g = create(html`<div>${list([1, 2, 3].map(row))}</div>`); g.insert(host()); let e1 = ''; try { g[Symbol.dispose](); } catch (e) { e1 = String(e); } return [e1, log]; });
  attempt('dispose, then insert', () => { const g = create(html`<i></i>`); const h = host(); g.insert(h); g[Symbol.dispose](); g.insert(h); return h.innerHTML; });
  attempt('onDifference wants the group', () => { const t = html`<i${attribute('title', 'a')}></i>`; const h = host('<i title="b"></i>'); const g: any = hydrate(h, t, () => { g.write(t); }); return h.innerHTML; });
  attempt('a setup that throws: what was corrected and written', () => {
    const t = setup(html`<p${attribute('title', 'new')}>${content('new')}</p>`, () => { throw new Error('setup'); }); const h = host('<p title="old">old</p>'); let e1 = ''; try { hydrate(h, t); } catch (e) { e1 = String(e); } return [e1, h.innerHTML]; });
  attempt('an empty literal', () => { const g = create(html``); const h = host(); g.insert(h); return h.innerHTML; });
  attempt('a footer after the list, one row missing', () => {
    const t = (n: number) => html`<main><h1>t</h1><ul>${list(Array.from({ length: n }, (_, i) => keyed(i, html`<li>${content(i)}</li>`)))}<li class="foot"><input${property('value', '', { attribute: 'value', editable: true })}></li></ul></main>`;
    const h = host(renderToString(t(2))); h.querySelector('input')!.value = 'typed'; const m = h.querySelector('h1'); const d: string[] = []; hydrate(h, t(3), (x) => { d.push(x.kind + ' ' + x.element.localName); }); return [h.innerHTML, d, h.querySelector('h1') === m, h.querySelector('input')!.value]; });
  return out;
}
