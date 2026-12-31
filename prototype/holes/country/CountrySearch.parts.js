// Hand-written compiler output for CountrySearch.tsx, dissolved: the server keeps the view as written,
// the client gets a graph: const -> computed, holes -> parts bound to sources, .map with key -> list.
import { template, h, ATTR, PROP, TEXT, CHILD, REF } from '../rt.js';
import { computed, instantiate, child, prop, attr, text, list, rowRefs } from '../parts/reactive.js';
import { Translate } from './translate.js';

const T_main = template(
  ['<main><label>', ' <input type="search"', '', '></label><p role="status">', ' ', '</p><ul', '>', '</ul><ul', '', '>', '</ul></main>'],
  [[CHILD], [REF, 'query'], [PROP, 'value', true], [CHILD], [CHILD], [REF, 'results'], [CHILD], [REF, 'chips'], [ATTR, 'aria-label'], [CHILD]],
);
const T_row = template(['<li><span>', '</span><span slot="support">', '</span><input type="checkbox"', '', '', '></li>'], [[TEXT], [TEXT], [REF, 'match'], [ATTR, 'aria-label'], [PROP, 'checked', true]]);
const T_chip = template(['<li><button', '>', '</button></li>'], [[REF, 'chip'], [TEXT]]);

export const init = ({ query = '', trip = [] }, use) => ({ query, trip, translate: use(Translate) });

// Server: the view as written.
export function CountrySearch({ countries }, { query, trip, translate }, refs) {
  const q = query.trim().toLowerCase();
  const match = countries.filter((c) => c.name.toLowerCase().includes(q));
  const byCode = new Map(countries.map((c) => [c.code, c]));
  return h(T_main, [
    translate('Country'),
    query,
    match.length,
    translate('found'),
    match.map(({ code, name, currencies }) => h(T_row, [name, currencies.join(', '), name, trip.includes(code)], code)),
    translate('Your trip'),
    trip.map((code) => h(T_chip, [byCode.get(code).name], code)),
  ]);
}

// Client: the same view as a graph. byCode depends only on countries, so typing no longer rebuilds it.
export function client({ countries }, { query, trip, translate }, node) {
  const q = computed(() => query.value.trim().toLowerCase());
  const match = computed(() => countries.value.filter((c) => c.name.toLowerCase().includes(q.value)));
  const byCode = computed(() => new Map(countries.value.map((c) => [c.code, c])));
  const [root, n] = instantiate(T_main, node);
  child(n[0], () => translate.value('Country'));
  prop(n[2], 'value', () => query.value, true);
  child(n[3], () => match.value.length);
  child(n[4], () => translate.value('found'));
  const rows = list(n[6], () => match.value, (c) => c.code, (item, node) => {
    const [root, r] = instantiate(T_row, node);
    text(r[0], () => item.value.name);
    text(r[1], () => item.value.currencies.join(', '));
    attr(r[3], 'aria-label', () => item.value.name);
    prop(r[4], 'checked', () => trip.value.includes(item.value.code), true);
    return { root, match: r[2] };
  });
  attr(n[8], 'aria-label', () => translate.value('Your trip'));
  const chips = list(n[9], () => trip.value, (code) => code, (item, node) => {
    const [root, r] = instantiate(T_chip, node);
    text(r[1], () => byCode.value.get(item.value).name);
    return { root, chip: r[0] };
  });
  return { root, refs: { query: n[1], results: n[5], chips: n[7], match: rowRefs(rows, 'match'), chip: rowRefs(chips, 'chip') } };
}

const rowOf = (rows, event) => {
  for (const [key, el] of rows) if (el.contains(event.target)) return key;
};

export function runtime(props, { query, trip }, refs) {
  refs.query.addEventListener('input', () => (query.value = refs.query.value));
  refs.results.addEventListener('change', (event) => {
    const code = rowOf(refs.match.value, event);
    if (code) trip.value = trip.value.includes(code) ? trip.value.filter((c) => c !== code) : [...trip.value, code];
  });
  refs.chips.addEventListener('click', (event) => {
    const code = rowOf(refs.chip.value, event);
    if (code) trip.value = trip.value.filter((c) => c !== code);
  });
}

export const meta = { view: CountrySearch };
