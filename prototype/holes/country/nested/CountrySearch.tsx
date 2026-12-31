// CountrySearch split into components: the rows and the status are their own modules.
import type { Live, Signals, Use } from '../../types.ts';
import { Translate } from '../translate.ts';
import { CountryRow, type Country } from './CountryRow.tsx';
import { Status } from './Status.tsx';
import { Panel } from './Panel.tsx';

export type Props = { countries: readonly Country[]; query?: string; trip?: readonly string[] };
export type Refs = {
  main: HTMLElement;
  query: HTMLInputElement;
  results: HTMLUListElement;
  row: Map<string, HTMLLIElement>; // a ref on a component is its root element
  empty: HTMLParagraphElement | null; // inside a condition: present only while nothing is found
  chips: HTMLUListElement | null;
  chip: Map<string, HTMLButtonElement>;
};

export const init = ({ query = '', trip = [] }: Props, use: Use) => ({ query, trip, translate: use(Translate) });
export type Model = ReturnType<typeof init>;

export function CountrySearch({ countries }: Props, { query, trip, translate }: Model, refs: Refs) {
  const q = query.trim().toLowerCase();
  const match = countries.filter((c) => c.name.toLowerCase().includes(q));
  const byCode = new Map(countries.map((c) => [c.code, c]));
  return (
    <main ref={refs.main}>
      <label>
        {translate('Country')} <input type="search" ref={refs.query} value={query} />
      </label>
      <Panel heading={translate('Results')}>
        <Status count={match.length} />
        <ul ref={refs.results}>
          {match.map((c) => <CountryRow key={c.code} ref={refs.row} country={c} checked={trip.includes(c.code)} />)}
        </ul>
        {!match.length && <p ref={refs.empty}>{translate('Nothing found')}</p>}
      </Panel>
      {trip.length ? (
        <ul ref={refs.chips} aria-label={translate('Your trip')}>
          {trip.map((code) => (
            <li key={code}><button ref={refs.chip}>{byCode.get(code)!.name}</button></li>
          ))}
        </ul>
      ) : (
        <p>{translate('No trip yet')}</p>
      )}
    </main>
  );
}

const rowOf = <K, E extends Element>(rows: ReadonlyMap<K, E>, event: Event) => {
  for (const [key, el] of rows) if (el.contains(event.target as Node)) return key;
};

// The checkbox lives in CountryRow; its change event bubbles to the list as it always does.
export function runtime(props: Signals<Props>, { query, trip }: Signals<Model>, refs: Live<Refs>) {
  refs.query.addEventListener('input', () => (query.value = refs.query.value));
  refs.results.addEventListener('change', (event) => {
    const code = rowOf(refs.row.value, event);
    if (code) trip.value = trip.value.includes(code) ? trip.value.filter((c) => c !== code) : [...trip.value, code];
  });
  // The chips come and go with the trip, so their clicks are caught where they always are.
  refs.main.addEventListener('click', (event) => {
    const code = rowOf(refs.chip.value, event);
    if (code) trip.value = trip.value.filter((c) => c !== code);
  });
}
