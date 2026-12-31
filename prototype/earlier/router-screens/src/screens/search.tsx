import { signal } from '@preact/signals-core';
import { For, type List, type Ref } from 'ui';
import type { Data } from '../data.js';

type Refs = { query: Ref<HTMLInputElement>; match: List<{ link: Ref<HTMLAnchorElement> }> };

export const Page = ({ ref: { query, match } }: { ref: Refs }) => (
  <main>
    <h1>Countries</h1>
    <input ref={query} />
    <For ref={match}>{({ link }) => <p><a ref={link} /></p>}</For>
  </main>
);

export const usePage = ({ query, match }: Refs, { countries }: Data, params: { query?: string }) => {
  const text = signal(params.query ?? '');
  query.prop('value', () => text.value);
  query.on('input', ({ currentTarget }) => { text.value = currentTarget.value; });
  match.each(
    () => (text.value ? countries.filter(({ name }) => name.toLowerCase().includes(text.value.toLowerCase())) : countries),
    ({ code }) => code,
    ({ link }, item) => {
      link.text(() => item.value.name);
      link.attr('href', () => `/country/${item.value.code}`);
    },
  );
};
