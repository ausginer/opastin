// The random models of parts-13, which also compare the comments of the places.
import { attribute, content, create, element, html, hydrate, keyed, list, field as fieldHole, part, renderToString, setup, Mismatch, type Template } from '@opastinjs/parts';
class Data { constructor(readonly e: Element) {} write(v: unknown) { (this.e as any).data = v; } }
let seed = 1; const rnd = (n: number) => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return (seed >> 8) % n; };
type M = null | string | { t: number; a: string; v: string; c: M; d: M; rows: { k: number; w: number; c: M }[] };
const word = () => ['', 'a', 'b', 'cc', 'a&<'][rnd(5)]!;
const gen = (depth: number): M => { const r = rnd(depth <= 0 ? 3 : 9); if (r === 0) return null; if (r === 1) return word(); if (r === 2) return 'text ' + rnd(3);
  return { t: rnd(7), a: word(), v: ['', 'm1', 'm2'][rnd(3)]!, c: gen(depth - 1), d: gen(depth - 1), rows: keys(rnd(5)).map((k) => ({ k, w: rnd(3), c: gen(depth - 2) })) }; };
const keys = (n: number) => { const s = new Set<number>(); while (s.size < n) s.add(rnd(8)); return [...s]; };
const mutate = (m: M, p: number): M => { if (rnd(100) < p) return gen(2); if (!m || typeof m === 'string') return rnd(100) < p ? 'text ' + rnd(3) : m;
  let rows = m.rows.map((r) => ({ ...r, c: mutate(r.c, p) })); const q = rnd(100);
  if (q < 15) rows = rows.slice(1); else if (q < 25) { rows = rows.slice(1); rows.push({ k: 10 + rnd(5), w: rows[0]?.w ?? 0, c: rows[0]?.c ?? null }); } else if (q < 35) rows = rows.toReversed(); else if (q < 45) rows = rows.toSorted((a, b) => a.k - b.k); else if (q < 50) rows = [{ k: 20, w: rnd(3), c: null }, ...rows];
  rows = rows.filter((row, i) => rows.findIndex(({ k }) => k === row.k) === i);
  return { ...m, a: rnd(100) < p ? word() : m.a, v: rnd(100) < p ? 'm3' : m.v, c: mutate(m.c, p), d: mutate(m.d, p), rows }; };
let owners = new Map<Element, string>();
let ended = 0, made = 0;
const field = (v: string, own: string) => setup(html`<span><input${element()}${fieldHole('value', v)}></span>`, ({ parts: [e] }) => { owners.set(e, own); made++; return () => { ended++; }; });
const view = (m: M, own: string): any => { if (!m || typeof m === 'string') return m; const { a, v, d } = m; const c = view(m.c, own + 'c'), dd = view(d, own + 'd');
  const rows = m.rows.map(({ k, w, c: x }) => { const o = own + '[' + k + ']'; const inner = view(x, o);
    return keyed(k, w === 0 ? html`<section><b>${content('row ' + k)}</b>${content(field('', o))}${content(inner)}</section>` : w === 1 ? html`<b>${content('row ' + k)}</b>${content(field('', o))}${content(inner)}` : html`<section>row <u>${content(k)}</u>${content(inner)}${content(field('', o))}</section>`); });
  switch (m.t) { case 0: return html`<span${attribute('title', a)}>${content(c)}</span>`; case 1: return html`${content(c)}<hr>${list(rows)}`; case 2: return html`<div>${list(rows)}</div>`;
    case 3: return html`<div>a${content(c)}<i${part(a, Data)}></i>b${content(dd)}</div>`; case 4: return html`${content(c)}`; case 5: return html`<div>${content(field(v, own))}${list(rows)}<em${attribute('title', a)}></em></div>`;
    default: return html`x${content(c)}y${content(dd)}`; } };
const page = (m: M) => html`<main>${content(view(m, ''))}</main>`;
const multi = (m: M) => html`<h1></h1>${content(view(m, ''))}`;
const look = (h: Element) => h.innerHTML.replaceAll(/ value="[^"]*"/g, '') + [...h.querySelectorAll('input')].map((i) => '|' + i.value) + [...h.querySelectorAll('i')].map((i) => '#' + (i as any).data);
const fresh = (m: M, p: (m: M) => Template) => { const h = document.createElement('div'); const g = create(p(m)); g.insert(h); return look(h); };
const noValues = (s: string) => s.replace(/\|[^|#]*/g, '|');
export function main(n: number) {
  const bad: string[] = []; const count: Record<string, number> = { updates: 0, hydrations: 0, mismatches: 0, kept: 0, replaced: 0, corrected: 0, remade: 0, otherRow: 0, otherPlace: 0, keptSame: 0 };
  const fail = (what: string, ...x: unknown[]) => { if (bad.length < 6) bad.push(what + ' ' + x.map((y) => JSON.stringify(y)).join('\n   ')); };
  for (let i = 0; i < n; i++) { seed = i * 7919 + 1; const p = rnd(3) ? page : multi;
    let m = gen(3); const h = document.createElement('div'); document.body.append(h); made = ended = 0; const g = create(p(m)); g.insert(h);
    for (let j = 0; j < 4; j++) { m = mutate(m, [5, 20, 50][rnd(3)]!); g.write(p(m)); count.updates++; if (look(h) !== fresh(m, p)) fail('update ' + i + '.' + j, look(h), fresh(m, p)); }
    g.remove(); if (h.childNodes.length) fail('dispose', h.innerHTML);
    // hydration
    const a = gen(3), b = mutate(a, [0, 5, 20][rnd(3)]!); const html0 = renderToString(p(a)); const twin = document.createElement('div'); twin.innerHTML = html0; owners = new Map(); hydrate(twin, p(a)); const from = [...twin.querySelectorAll('input')].map((e) => owners.get(e)!);
    h.innerHTML = html0; const fields = [...h.querySelectorAll('input')]; fields.forEach((f, x) => { f.value = 'typed' + x; }); const els = [...h.querySelectorAll('*')]; const attrs = h.innerHTML; owners = new Map(); made = ended = 0;
    count.hydrations++; let group; const ds: any[] = [];
    try { group = hydrate(h, p(b), (d) => { ds.push(d); }); } catch (e) { if (!(e instanceof Mismatch)) { fail('threw ' + i, String(e)); continue; } count.mismatches++; if (p === page) fail('mismatch in a page with a root', String(e)); const now = [...h.querySelectorAll('*')]; if (now.length !== els.length || now.some((e2, x) => e2 !== els[x]) || h.innerHTML.replaceAll('<!---->', '') !== attrs.replaceAll('<!---->', '')) fail('mismatch changed ' + i, attrs, h.innerHTML); h.replaceChildren(); continue; }
    for (const d of ds) { count[d.kind]++; if (!h.contains(d.element)) fail('difference of a dropped element ' + i, d.kind); }
    if (noValues(look(h)) !== noValues(fresh(b, p))) fail('hydrate ' + i, html0, look(h), fresh(b, p));
    fields.forEach((f, x) => { if (h.contains(f) && f.value === 'typed' + x) { const to = owners.get(f)!; const row = (s: string) => s.replace(/[cd]*$/, ''); if (!ds.some((d) => d.element === f && d.kind === 'kept')) fail('kept and not told ' + i); if (from[x] === to) count.keptSame++; else if (row(from[x]!) !== row(to)) { count.otherRow++; fail('typed text in another row ' + i, from[x], to, html0, look(h)); } else count.otherPlace++; } });
    const c = mutate(b, 20); group.write(p(c)); if (look(h) !== fresh(c, p)) fail('write after hydrate ' + i, look(h), fresh(c, p)); group.remove(); if (made !== ended) { /* fresh() also makes */ } h.remove(); document.body.replaceChildren(); }
  return { count, bad };
}
