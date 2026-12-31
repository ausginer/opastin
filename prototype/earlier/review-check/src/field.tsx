import { computed } from '@preact/signals-core';
import { For, type List, type Ref } from 'ui';
import { Card, type CardRefs, useCard } from './card.js';
import { type Country, Picker, search } from './picker.js';

export type FieldRefs = {
  query: Ref<HTMLInputElement>;
  options: Ref<HTMLUListElement>;
  match: List<{ option: Ref; flag: Ref; name: Ref }>;
  card: List<CardRefs>;
};

export const Field = ({ ref: { query, options, match, card }, label }: { ref: FieldRefs; label: string }) => (
  <section>
    <label for={query}>{label}</label>
    <input ref={query} role="combobox" autocomplete="off" aria-controls={options} />
    <ul ref={options} role="listbox">
      <For ref={match}>
        {({ option, flag, name }) => <li ref={option} role="option"><span ref={flag} /> <span ref={name} /></li>}
      </For>
    </ul>
    <For ref={card}>{(ref) => <Card ref={ref} />}</For>
  </section>
);

export const useField = ({ query, match, card }: FieldRefs, { countries }: { countries: readonly Country[] }, model = new Picker()) => {
  const matches = computed(() => (model.open.value ? search(countries, model.query.value) : []));

  query.prop('value', () => model.query.value);
  query.attr('aria-expanded', () => String(matches.value.length > 0));
  query.on('input', ({ currentTarget }) => model.type(currentTarget.value));
  query.on('keydown', ({ key }) => {
    const { value: list } = matches;
    const active = list[model.active.value];
    if (key === 'ArrowDown') model.move(1, list.length);
    else if (key === 'ArrowUp') model.move(-1, list.length);
    else if (key === 'Escape') model.close();
    else if (key === 'Enter' && active) model.pick(active);
  });

  match.each(() => matches.value, ({ code }) => code, ({ option, flag, name }, item, index) => {
    flag.text(() => item.value.flag);
    name.text(() => item.value.name);
    option.attr('aria-selected', () => String(index.value === model.active.value));
    option.on('click', () => model.pick(item.value));
  });

  card.when(() => countries.find(({ code }) => code === model.selected.value), useCard);
};
