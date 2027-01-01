import {
  attribute,
  content,
  create,
  element,
  html,
  keyed,
  list,
  property,
  setup,
  type Part,
  type PartHole,
} from '../../src/index.ts';

// What TypeScript infers from a literal, and the mistakes that it reports.

type Item = Readonly<{ id: number; state: string; name: string }>;

const item = ({ state, name }: Item) =>
  html`<li${attribute('class', state)}>${content(name)}<button${element<HTMLButtonElement>()}></button></li>`;
const items = (rows: readonly Item[]) =>
  html`<ul>${list(rows.map((row) => keyed(row.id, item(row))))}</ul>`;
const tea: Item = { id: 1, state: 'new', name: 'Tea' };

const group = create(item(tea));
const [state, name, button] = group.parts;
state.write(false);
name.write(item(tea));
button.disabled = true;
group.write(item(tea));
create(items([])).parts[0].write([keyed(1, item(tea))]);
setup(item(tea), ({ root, parts }) => {
  root?.append('');
  parts[2].disabled = true;
});

// A row can be one of several literals, and a button without a type is an element.
keyed(
  1,
  tea.id > 1
    ? item(tea)
    : setup(
        html`<li><button${element()}></button></li>`,
        ({ parts: [more] }) => {
          more.addEventListener('click', () => {});
          // @ts-expect-error not every element can be disabled
          more.disabled = true;
        },
      ),
);

class ClassNames implements Part<readonly string[]> {
  static toAttribute(names: readonly string[]): string {
    return names.join(' ');
  }

  readonly #element: Element;
  readonly #name: string;

  constructor(target: Element, { name }: PartHole) {
    this.#element = target;
    this.#name = name;
  }

  write(names: readonly string[]): void {
    this.#element.setAttribute(this.#name, ClassNames.toAttribute(names));
  }
}

class WithoutServerForm implements Part<readonly string[]> {
  readonly #element: Element;

  constructor(target: Element) {
    this.#element = target;
  }

  write(names: readonly string[]): void {
    this.#element.replaceChildren(...names);
  }
}

create(html`<i${attribute('class', ['a'], ClassNames)}></i>`).parts[0].write([
  'b',
]);
property('names', ['a'], {}, WithoutServerForm);

// @ts-expect-error the class doesn't say what the server writes
attribute('class', ['a', 'b'], WithoutServerForm);
// @ts-expect-error the same for a property that the server writes
property('names', ['a'], { attribute: 'names' }, WithoutServerForm);
// @ts-expect-error a list isn't what an attribute takes
property('names', ['a'], { attribute: 'names' });
// @ts-expect-error a row without one of its values
items([{ id: 1, state: 'new' }]);
// @ts-expect-error a row without a key
list([item(tea)]);
// @ts-expect-error a value that isn't text
content(Symbol('a'));
// @ts-expect-error an object from elsewhere isn't a template
content({ chunks: ['<b>'], holes: [], key: 1, setups: [] });
// @ts-expect-error a hole without its value
attribute('class');
/* eslint-disable @typescript-eslint/no-unsafe-call -- the type is an error */
// @ts-expect-error there are three parts
create(item(tea)).parts[3].write('');
/* eslint-enable @typescript-eslint/no-unsafe-call */
// @ts-expect-error a template with other holes
group.write(items([]));
// @ts-expect-error the element has no value
button.write = '';
