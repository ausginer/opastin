// The source the author writes. CountrySearch.js beside it is what a compiler would emit.
import type { Live, Signals, Use } from '../../types.ts';
import { Translate } from '../translate.ts';

type Country = { code: string; name: string; currencies: readonly string[] };
export type Props = { countries: readonly Country[]; query?: string; trip?: readonly string[] };
export type Refs = {
  query: HTMLInputElement;
  results: HTMLUListElement;
  match: Map<string, HTMLInputElement>; // one per row: it sits inside .map
  chips: HTMLUListElement;
  chip: Map<string, HTMLButtonElement>;
};

export const init = ({ query = '', trip = [] }: Props, use: Use) => ({ query, trip, translate: use(Translate) });
export type Model = ReturnType<typeof init>;

export function CountrySearch({ countries }: Props, { query, trip, translate }: Model, refs: Refs) {
  const q = query.trim().toLowerCase();
  const match = countries.filter((c) => c.name.toLowerCase().includes(q));
  const byCode = new Map(countries.map((c) => [c.code, c]));
  return (
    <main>
      <label>
        {translate('Country')} <input type="search" ref={refs.query} value={query} />
      </label>
      <p role="status">{match.length} {translate('found')}</p>
      <ul ref={refs.results}>
        {match.map(({ code, name, currencies }) => (
          <li key={code}>
            <span>{name}</span>
            <span slot="support">{currencies.join(', ')}</span>
            <input type="checkbox" ref={refs.match} aria-label={name} checked={trip.includes(code)} />
          </li>
        ))}
      </ul>
      <ul ref={refs.chips} aria-label={translate('Your trip')}>
        {trip.map((code) => (
          <li key={code}><button ref={refs.chip}>{byCode.get(code)!.name}</button></li>
        ))}
      </ul>
    </main>
  );
}

// Which row an event came from: the key whose element contains the target.
const rowOf = <K, E extends Element>(rows: ReadonlyMap<K, E>, event: Event) => {
  for (const [key, el] of rows) if (el.contains(event.target as Node)) return key;
};

export function runtime(props: Signals<Props>, { query, trip }: Signals<Model>, refs: Live<Refs>) {
  refs.query.addEventListener('input', () => (query.value = refs.query.value)); refs.match.value.get('FI').focus();
  refs.results.addEventListener('change', (event) => {
    const code = rowOf(refs.match.value, event);
    if (code) trip.value = trip.value.includes(code) ? trip.value.filter((c) => c !== code) : [...trip.value, code];
  });
  refs.chips.addEventListener('click', (event) => {
    const code = rowOf(refs.chip.value, event);
    if (code) trip.value = trip.value.filter((c) => c !== code);
  });
}
