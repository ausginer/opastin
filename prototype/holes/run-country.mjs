import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { renderToString, setMarkers } from './rt.js';
const VARIANT = process.env.VARIANT ?? ''; // '' or parts-preact or parts-alien
const CountrySearch = await import(VARIANT === 'nested' ? './country/nested/CountrySearch.js' : VARIANT === 'compiled' ? './country/CountrySearch.compiled.js' : VARIANT ? './country/CountrySearch.parts.js' : './country/CountrySearch.js');
import { en } from './country/translate.js';

const countries = JSON.parse(readFileSync('../countries-data/slim.json', 'utf8')).map((c) => ({ code: c.alpha2Code, name: c.name, currencies: (c.currencies ?? []).map((x) => x.code ?? x) }));
if (VARIANT) setMarkers(false); // the parts runtime hydrates without markers
const server = (props, model, provide = new Map(), list = countries) => renderToString(CountrySearch, { countries: list, ...props }, provide, model && { ...model, translate: en });
const { Translate, toRussian } = await import('./country/translate.js');

let s = 7;
const rnd = () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const pick = (a) => a[Math.floor(rnd() * a.length)];
const queries = ['', 'a', 'land', 'fin', 'ia', 'united', 'zz', 'an', 'o', 'sw', 'i'];
const pool = ['FI', 'SE', 'NO', 'IS', 'DK', 'DE', 'FR', 'CH', 'NL', 'PL', 'AX', 'GB', 'US', 'NZ', 'IE'];
const randomModel = () => { const k = Math.floor(rnd() * 7), chosen = []; while (chosen.length < k) { const c = pick(pool); if (!chosen.includes(c)) chosen.push(c); } return { query: pick(queries), trip: chosen }; };
const cases = Array.from({ length: 80 }, (_, i) => { const model = randomModel(); return { i, model, html: server({}, model) }; });
const hydration = Array.from({ length: 12 }, () => { const m = randomModel(), props = { query: m.query, trip: m.trip }, next = randomModel(); return { props, html: server(props), next: { model: next, html: server({}, next) } }; });
// The server rendered something the client will not: another list, another language, one renamed country.
const mismatches = [
  { name: 'fewer countries', html: server({ query: '', trip: ['FI'] }, undefined, new Map(), countries.slice(0, 200)), props: { query: '', trip: ['FI'] }, expected: server({}, { query: '', trip: ['FI'] }) },
  { name: 'another language', html: server({ query: 'sw', trip: [] }, undefined, new Map([[Translate, toRussian]])), props: { query: 'sw', trip: [] }, expected: server({}, { query: 'sw', trip: [] }) },
  { name: 'one row differs', html: server({ query: '', trip: ['SE'] }, undefined, new Map(), countries.map((c) => (c.code === 'FI' ? { ...c, name: 'Suomi' } : c))), props: { query: '', trip: ['SE'] }, expected: server({}, { query: '', trip: ['SE'] }) },
];
const early = { props: { query: 'fi', trip: ['SE'] }, html: server({ query: 'fi', trip: ['SE'] }), typed: 'finl', expected: server({}, { query: 'finl', trip: ['SE'] }) };

const pw = createRequire('/workspaces/material-x/package.json')('playwright');
const page = (body) => '<!doctype html><meta charset=utf-8><body>' + body;
for (const engine of process.argv[2] ? [process.argv[2]] : ['chromium', 'firefox', 'webkit']) {
  const b = await pw[engine].launch(), p = await b.newPage(), errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  let delay = 0;
  await p.route('**/*', async (r) => {
    const url = new URL(r.request().url());
    if (url.pathname === '/test') return r.fulfill({ contentType: 'text/html', body: page('<script type=application/json id=d>' + JSON.stringify({ countries, cases, hydration, early, mismatches }) + '</script><script type=module src=/country-test' + (VARIANT && '-' + VARIANT) + '.js></script>') });
    if (url.pathname === '/app') return r.fulfill({ contentType: 'text/html', body: page('<div id=app>' + server({ trip: ['FI'] }) + '</div><script type=application/json id=d>' + JSON.stringify({ countries, props: { trip: ['FI'] } }) + '</script><script type=module src=/country-app' + (VARIANT && '-' + VARIANT) + '.js></script>') });
    if (delay) await new Promise((res) => setTimeout(res, delay));
    return r.fulfill({ contentType: 'text/javascript', body: readFileSync('dist' + url.pathname) });
  });
  await p.goto('http://probe.test/test');
  await p.waitForFunction('window.report', null, { timeout: 60000 }).catch(() => {});
  const report = await p.evaluate(() => window.report);
  const h = report?.hydrate ?? [];
  console.log(engine.padEnd(8), 'fresh', report?.fresh[0] + '/80', report?.fresh[1][0] ?? '',
    '| updates', report?.update[0] + '/80', report?.update[1][0] ?? '',
    '| hydration: mutations', h.map((x) => x.mutations ?? x.elements + ' elements/' + x.text + ' text').slice(0, 4).join(', ') + '…', 'max', Math.max(...h.map((x) => x.elements ?? x.mutations)), 'comments', h.map((x) => x.comments ?? '-').join(','), 'nodes kept', h.every((x) => x.kept), 'next', h.every((x) => x.next === 'same') ? 'same' : JSON.stringify(h.find((x) => x.next !== 'same')),
    '| early input', JSON.stringify(report?.early), '| controls', JSON.stringify(report?.controls), '| leaks', JSON.stringify(report?.leaks));
  if (report?.mismatch) for (const m of report.mismatch) console.log('    mismatch', JSON.stringify(m));

  // Interaction: type before the script arrives, then click.
  delay = 400;
  await p.goto('http://probe.test/app', { waitUntil: 'commit' });
  await p.locator('input[type=search]').fill('land');
  await p.waitForFunction('window.ready', null, { timeout: 5000 });
  delay = 0;
  const state = () => p.evaluate(() => ({
    status: document.querySelector('[role=status]').textContent,
    rows: document.querySelectorAll('input[type=checkbox]').length,
    checked: [...document.querySelectorAll('input[type=checkbox]:checked')].map((i) => i.ariaLabel ?? i.getAttribute('aria-label')).join(','),
    chips: [...document.querySelectorAll('main > ul:last-of-type button')].map((b) => b.textContent).join(','),
    signal: window.signal,
  }));
  const steps = [['typed land before the script', await state()]];
  await p.getByRole('checkbox', { name: 'Iceland' }).click();
  steps.push(['checked Iceland', await state()]);
  await p.getByRole('button', { name: 'Finland' }).click();
  steps.push(['removed the Finland chip', await state()]);
  await p.locator('input[type=search]').fill('');
  steps.push(['cleared the query', await state()]);
  await p.evaluate(() => window.language('ru'));
  steps.push(['switched the language', { ...(await state()), trip: await p.evaluate(() => document.querySelector('main > ul:last-of-type').getAttribute('aria-label')), heading: await p.evaluate(() => document.querySelector('h2')?.textContent ?? null) }]);
  await p.locator('input[type=search]').fill('zz');
  steps.push(['typed zz', { ...(await state()), note: await p.evaluate(() => [...document.querySelectorAll('main p:not([role])')].map((x) => x.textContent).join(' | ')) }]);
  for (const [t, v] of steps) console.log('   ', t.padEnd(30), JSON.stringify(v));
  console.log('    errors', errors.join(' | ') || 'none');
  await b.close();
}
