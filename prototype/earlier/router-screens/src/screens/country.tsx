import { For, type List, type Ref } from 'ui';
import type { Data } from '../data.js';

type Refs = { title: Ref; currency: List<{ money: Ref }> };

export const Page = ({ ref: { title, currency } }: { ref: Refs }) => (
  <main>
    <a href="/">All countries</a>
    <h1 ref={title} />
    <ul><For ref={currency}>{({ money }) => <li ref={money} />}</For></ul>
  </main>
);

export const usePage = ({ title, currency }: Refs, { countries }: Data, { code }: { code?: string }) => {
  const country = countries.find((c) => c.code === code)!;
  title.text(() => `${country.flag} ${country.name}`);
  currency.each(() => country.currencies, (c) => c.code, ({ money }, item) => {
    money.text(() => item.value.name);
  });
};
