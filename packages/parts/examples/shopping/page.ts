import { ClassNames } from './class-names.ts';
import {
  attribute,
  content,
  element,
  html,
  keyed,
  list,
  property,
  setup,
  type Row,
  type Template,
} from '@opastinjs/parts';

// The view, for the server and the browser. Each function returns a literal with its
// values.

export type Item = Readonly<{
  id: number;
  name: string;
  count: number;
  isBought: boolean;
}>;

export type State = Readonly<{
  /** The text in the field. */
  draft: string;
  items: readonly Item[];
  /** What happened last. */
  message: string | Readonly<{ removed: Item }> | null;
}>;

/** What the buttons of a row do. */
export type RowActions = Readonly<{
  /** Adds one, and returns the new count. */
  addOne: (id: number) => number;
  toggle: (id: number) => void;
  remove: (id: number) => void;
}>;

export type Actions = RowActions &
  Readonly<{
    edit: (draft: string) => void;
    add: () => void;
    reverse: () => void;
    putBack: () => void;
  }>;

const createWantedRow = (
  { id, name, count }: Item,
  { addOne, toggle, remove }: RowActions,
) =>
  setup(
    html`<li${attribute('class', ['item', count > 1 ? 'many' : 'one'], ClassNames)}><span>${content(name)}</span> <b>${content(count)}</b> <button type="button"${element()}>One more</button> <button type="button"${element()}>Bought</button> <button type="button"${element()}>Remove</button></li>`,
    ({ parts: [names, , number, more, bought, gone] }) => {
      more.addEventListener('click', () => {
        // Only this number and the class change, so nothing else is compared.
        number.write(addOne(id));
        names.write(['item', 'many']);
      });
      bought.addEventListener('click', () => {
        toggle(id);
      });
      gone.addEventListener('click', () => {
        remove(id);
      });
    },
  );

const createBoughtRow = ({ id, name }: Item, { toggle }: RowActions) =>
  setup(
    html`<li class="bought"><s>${content(name)}</s> <button type="button"${element()}>Not yet</button></li>`,
    ({ parts: [, back] }) => {
      back.addEventListener('click', () => {
        toggle(id);
      });
    },
  );

/** A row that is bought is another literal, so its key keeps the place and no element. */
const createRow = (item: Item, actions: RowActions): Row =>
  keyed(
    item.id,
    item.isBought
      ? createBoughtRow(item, actions)
      : createWantedRow(item, actions),
  );

const createMessage = (
  message: State['message'],
  putBack: () => void,
): Template | string | null =>
  typeof message === 'object' && message
    ? setup(
        html`Removed <i>${content(message.removed.name)}</i>. <button type="button"${element()}>Put it back</button>`,
        ({ parts: [, button] }) => {
          button.addEventListener('click', putBack);
        },
      )
    : message;

const createItems = (items: readonly Item[], actions: RowActions) =>
  html`<ul>${list(items.map((item) => createRow(item, actions)))}</ul>`;

export const createPage = (
  { draft, items, message }: State,
  actions: Actions,
): Template =>
  setup(
    html`<section><h1>Shopping</h1><p><input aria-label="What to buy"${element<HTMLInputElement>()}${property('value', draft, { attribute: 'value', editable: true })}> <button type="button"${element()}>Add</button> <button type="button"${element()}>Reverse</button></p>${content(createItems(items, actions))}<p role="status">${content(createMessage(message, actions.putBack))}</p></section>`,
    ({ parts: [field, , add, reverse] }) => {
      field.addEventListener('input', () => {
        actions.edit(field.value);
      });
      add.addEventListener('click', actions.add);
      reverse.addEventListener('click', actions.reverse);
    },
  );
