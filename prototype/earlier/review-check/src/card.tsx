import { For, type List, type Ref } from 'ui';
import type { Country } from './picker.js';

export type CardRefs = {
  image: Ref<HTMLImageElement>;
  title: Ref;
  currencies: List<{ money: Ref }>;
};

export const Card = ({ ref: { image, title, currencies } }: { ref: CardRefs }) => (
  <article>
    <img ref={image} alt="" width="160" />
    <h2 ref={title} />
    <ul><For ref={currencies}>{({ money }) => <li ref={money} />}</For></ul>
  </article>
);

export const useCard = ({ image, title, currencies }: CardRefs, country: { readonly value: Country }) => {
  image.attr('src', () => country.value.image);
  title.text(() => country.value.name);
  currencies.each(() => country.value.currencies, ({ code }) => code, ({ money }, { value }) => {
    money.text(() => `${value.name} (${value.symbol})`);
  });
};
