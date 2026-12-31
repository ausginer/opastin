import { signal } from '@preact/signals-core';

export type Currency = Readonly<{ code: string; name: string; symbol: string }>;
export type Country = Readonly<{ code: string; name: string; flag: string; image: string; currencies: readonly Currency[] }>;

export function search(countries: readonly Country[], query: string): readonly Country[] {
  const text = query.trim().toLowerCase();
  return text ? countries.filter(({ name }) => name.toLowerCase().includes(text)).slice(0, 8) : [];
}

export class Picker {
  readonly query = signal('');
  readonly open = signal(false);
  readonly active = signal(0);
  readonly selected;

  constructor(initialCode?: string) {
    this.selected = signal(initialCode);
  }

  type(text: string): void {
    this.query.value = text;
    this.active.value = 0;
    this.open.value = true;
  }

  move(step: number, count: number): void {
    if (count) this.active.value = (this.active.value + step + count) % count;
  }

  pick({ code, name }: Country): void {
    this.selected.value = code;
    this.query.value = name;
    this.open.value = false;
  }

  close(): void {
    this.open.value = false;
  }
}
