// Hand-written compiler output for CountrySearch.tsx: templates with holes, the view body unchanged,
// init and runtime as written, and meta for the runtimes.
import { template, h, ATTR, PROP, TEXT, CHILD, REF } from '../rt.js';
import { Translate } from './translate.js';

const T_main = template(
  ['<main><label>', ' <input type="search"', '', '></label><p role="status">', ' ', '</p><ul', '>', '</ul><ul', '', '>', '</ul></main>'],
  [[CHILD], [REF, 'query'], [PROP, 'value', true], [CHILD], [CHILD], [REF, 'results'], [CHILD], [REF, 'chips'], [ATTR, 'aria-label'], [CHILD]],
);
const T_row = template(
  ['<li><span>', '</span><span slot="support">', '</span><input type="checkbox"', '', '', '></li>'],
  [[TEXT], [TEXT], [REF, 'match'], [ATTR, 'aria-label'], [PROP, 'checked', true]],
);
const T_chip = template(['<li><button', '>', '</button></li>'], [[REF, 'chip'], [TEXT]]);

export const init = ({ query = '', trip = [] }, use) => ({ query, trip, translate: use(Translate) });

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

export const meta = { view: CountrySearch, lists: ['match', 'chip'] };
