// One result row: a component with no model of its own.
import type { Signals } from '../../types.ts';

export type Country = { code: string; name: string; currencies: readonly string[] };
export type Props = { country: Country; checked: boolean };

export function CountryRow({ country, checked }: Props) {
  return (
    <li>
      <span>{country.name}</span>
      <span slot="support">{country.currencies.join(', ')}</span>
      <input type="checkbox" aria-label={country.name} checked={checked} />
    </li>
  );
}
