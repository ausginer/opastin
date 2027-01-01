import { createPage, type Actions, type Item, type State } from './page.ts';
import { hydrate, type Difference } from '@opastinjs/parts';

const host = document.querySelector('#app')!;
const report = document.querySelector('#differences')!;
let state = JSON.parse(document.querySelector('#state')!.textContent) as State;

/** Writes the whole page. Only what differs from the last values reaches the DOM. */
function update(change: Partial<State>): void {
  state = { ...state, ...change };
  page.write(createPage(state, actions));
}

const change = (id: number, next: (item: Item) => Partial<Item>) =>
  state.items.map((item) =>
    item.id === id ? { ...item, ...next(item) } : item,
  );

const actions: Actions = {
  edit(draft) {
    state = { ...state, draft };
  },
  add() {
    const name = state.draft.trim();

    if (name) {
      const id = Math.max(0, ...state.items.map((item) => item.id)) + 1;
      update({
        draft: '',
        items: [...state.items, { id, name, count: 1, isBought: false }],
        message: `Added ${name}`,
      });
    }
  },
  reverse() {
    update({ items: state.items.toReversed(), message: null });
  },
  addOne(id) {
    // The row writes the number itself.
    state = {
      ...state,
      items: change(id, ({ count }) => ({ count: count + 1 })),
    };
    return state.items.find((item) => item.id === id)!.count;
  },
  toggle(id) {
    update({
      items: change(id, ({ isBought }) => ({ isBought: !isBought })),
      message: null,
    });
  },
  remove(id) {
    const removed = state.items.find((item) => item.id === id)!;
    update({
      items: state.items.filter((item) => item !== removed),
      message: { removed },
    });
  },
  putBack() {
    if (typeof state.message === 'object' && state.message) {
      update({ items: [...state.items, state.message.removed], message: null });
    }
  },
};

/** Tells on the page what `parts` has told. */
function show(difference: Difference): void {
  const { kind } = difference;
  const line = document.createElement('li');

  if ('reason' in difference) {
    line.textContent = `${kind} <${difference.element.localName}>: ${difference.reason.message}`;
  } else {
    const { element, property } = difference;
    line.textContent = `${kind} the user's ${property} of <${element.localName}>`;

    if (kind === 'kept' && element instanceof HTMLInputElement) {
      actions.edit(element.value);
    }
  }

  report.append(line);
}

const page = hydrate(host, createPage(state, actions), show);
document.querySelector('#loading')!.textContent = 'The script has loaded.';
