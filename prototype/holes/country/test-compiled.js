// Differential test: the server's string is the oracle for every client path.
import { mount, batch, stats } from '../parts/reactive.js';
import * as CountrySearch from './CountrySearch.compiled.js';
import { en } from './translate.js';

const { countries, cases, hydration, early, mismatches } = JSON.parse(document.getElementById('d').textContent);
const esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const ser = (n) => { let s = ''; for (let c = n.firstChild; c; c = c.nextSibling) s += c.nodeType === 3 ? esc(c.data) : c.nodeType === 8 ? '<!--' + c.data + '-->' : el(c); return s; };
const el = (e) => {
  const input = e.localName === 'input';
  const attrs = [...e.attributes].filter((a) => !(input && (a.name === 'value' || a.name === 'checked'))).map((a) => a.name + '=' + JSON.stringify(a.value)).sort();
  if (input) attrs.push('.value=' + JSON.stringify(e.value), '.checked=' + e.checked);
  return '<' + e.localName + ' ' + attrs.join(' ') + '>' + ser(e) + '</' + e.localName + '>';
};
const parse = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d; };
const diff = (a, b) => { let i = 0; while (a[i] === b[i]) i++; return { at: i, client: a.slice(i - 40, i + 80), server: b.slice(i - 40, i + 80) }; };
const same = (host, html) => { const a = ser(host), b = ser(parse(html)); return a === b ? null : diff(a, b); };
const set = (model, m) => batch(() => { model.query.value = m.query; model.trip.value = m.trip; });
const all = (root) => { const out = []; const w = document.createTreeWalker(root, 0xffffffff); for (let n = w.currentNode; n; n = w.nextNode()) out.push(n); return out; };
const report = { fresh: [0, []], update: [0, []], hydrate: [], early: null };

for (const c of cases) {
  const host = document.createElement('div');
  mount(CountrySearch, { countries }, host, { model: { ...c.model, translate: en } });
  const d = same(host, c.html);
  d ? report.fresh[1].push({ i: c.i, ...d }) : report.fresh[0]++;
}
{
  const host = document.createElement('div');
  document.body.append(host);
  const { model } = mount(CountrySearch, { countries }, host, { model: { ...cases[0].model, translate: en } });
  for (const c of cases) {
    set(model, c.model);
    const d = same(host, c.html);
    d ? report.update[1].push({ i: c.i, ...d }) : report.update[0]++;
  }
  host.remove();
}
for (const hc of hydration) {
  const host = document.createElement('div');
  host.innerHTML = hc.html;
  document.body.append(host);
  const before = all(host);
  const mo = new MutationObserver(() => {});
  mo.observe(host, { subtree: true, childList: true, attributes: true, characterData: true });
  const { model } = mount(CountrySearch, { countries, ...hc.props }, host, { hydrate: true });
  // Hydration may split text the parser joined and add empty text nodes for empty groups; it touches no element.
  const records = mo.takeRecords();
  mo.disconnect();
  const touchesElements = (r) => r.type === 'attributes' || [...r.addedNodes, ...r.removedNodes].some((n) => n.nodeType !== 3);
  const elements = records.filter(touchesElements).length, text = records.length - elements;
  const after = all(host), els = (l) => l.filter((n) => n.nodeType === 1);
  const kept = els(before).length === els(after).length && els(before).every((n, i) => n === els(after)[i]);
  const comments = after.filter((n) => n.nodeType === 8).length;
  set(model, hc.next.model);
  const d = same(host, hc.next.html);
  report.hydrate.push({ elements, text, comments, kept, next: d ?? 'same' });
  host.remove();
}
{
  const host = document.createElement('div');
  host.innerHTML = early.html;
  document.body.append(host);
  host.querySelector('input[type=search]').value = early.typed; // typed before the script ran
  mount(CountrySearch, { countries, ...early.props }, host, { hydrate: true });
  report.early = same(host, early.expected) ?? 'same';
  host.remove();
}
{
  // Negative controls: the comparison must notice a wrong model and a broken reorder.
  const host = document.createElement('div');
  mount(CountrySearch, { countries }, host, { model: { query: '', trip: ['FI', 'SE'], translate: en } });
  const wrong = same(host, cases.find((c) => c.model.trip.join() !== 'FI,SE' || c.model.query !== '').html);
  const items = host.querySelectorAll('main ul:last-of-type li');
  items[0].before(items[1]); // a reorder the runtime did not make
  const shuffled = same(host, (() => { const d = document.createElement('div'); mount(CountrySearch, { countries }, d, { model: { query: '', trip: ['FI', 'SE'], translate: en } }); return d.innerHTML; })());
  report.controls = { wrongModel: wrong ? 'detected' : 'MISSED', foreignReorder: shuffled ? 'detected' : 'MISSED' };
}
// The server rendered something else: the part that differs is rendered afresh and the result is the client's.
report.mismatch = [];
for (const m of mismatches) {
  const host = document.createElement('div');
  host.innerHTML = m.html;
  document.body.append(host);
  const main = host.firstElementChild, before = stats.mismatches;
  mount(CountrySearch, { countries, ...m.props }, host, { hydrate: true });
  report.mismatch.push({ case: m.name, detected: stats.mismatches - before, mainKept: host.firstElementChild === main, result: same(host, m.expected) ?? 'same' });
  host.remove();
}
{
  // Leaks: a row that leaves the list disposes its effects. 7 effects for the component, 4 per result row, 1 per chip.
  const host = document.createElement('div');
  const base = stats.live;
  const { model, dispose } = mount(CountrySearch, { countries }, host, { model: { query: '', trip: [], translate: en } });
  const at = (q) => { model.query.value = q; return stats.live - base; };
  const live = { all: stats.live - base, finl: at('finl'), zz: at('zz'), back: at(''), again: at('finl') };
  const runs = stats.runs;
  model.trip.value = ['FI'];
  live.runsWhenOneRowIsShownAndTripChanges = stats.runs - runs;
  dispose();
  live.afterDispose = stats.live - base;
  report.leaks = live;
}
window.report = report;
