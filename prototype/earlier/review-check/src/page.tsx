import type { Ref } from 'ui';
import { Field, type FieldRefs, useField } from './field.js';
import { Panel } from './panel.js';
import { type Country, Picker } from './picker.js';

type PageRefs = { from: FieldRefs; to: FieldRefs; swap: Ref<HTMLButtonElement> };

export const Page = ({ ref: { from, to, swap } }: { ref: PageRefs }) => (
  <main>
    <Panel title="Your trip">
      <Field ref={from} label="From" />
      <button ref={swap} type="button">Swap</button>
      <Field ref={to} label="To" />
    </Panel>
  </main>
);

type Props = { countries: readonly Country[]; fromCode?: string; toCode?: string };

export const usePage = ({ from, to, swap }: PageRefs, { countries, fromCode, toCode }: Props) => {
  const origin = new Picker(fromCode);
  const destination = new Picker(toCode);

  useField(from, { countries }, origin);
  useField(to, { countries }, destination);
  swap.on('click', () => {
    [origin.selected.value, destination.selected.value] = [destination.selected.value, origin.selected.value];
  });
};
