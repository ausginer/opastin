import { signal } from '@preact/signals-core';
import { For, type List, type Ref } from 'ui';
export { useCard, Card } from './card.js';
export { signal };
type Rows = { rows: List<{ field: Ref<HTMLInputElement>; box: Ref<HTMLInputElement> }> };
export const Rows = ({ ref: { rows } }: { ref: Rows }) => <main><For ref={rows}>{({ field, box }) => <p><input ref={field} /><input ref={box} type="checkbox" /></p>}</For></main>;
export const log: string[] = [];
export const useRows = ({ rows }: Rows, items: { readonly value: readonly string[] }) => {
  rows.each(() => items.value, (k) => k, ({ field, box }, item) => {
    box.prop('checked', () => false);
    field.on('input', ({ currentTarget }) => { log.push(item.value + ' got ' + currentTarget.value); });
  });
};
export const useBroken = (refs: any, ticks: { value: number }) => {
  refs.a.text(() => { log.push('effect ' + ticks.value); return 'x'; });
  refs.a.on('click', () => log.push('click'));
  refs.typo.text(() => 'y');
};
