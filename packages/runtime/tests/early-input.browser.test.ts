import { afterEach, describe, expect, it } from 'vitest';
import { hydrate, renderToString } from '../src/index.ts';
import { signal } from '../src/signals.ts';
import {
  attribute,
  content,
  elementRef,
  fragment,
  instance,
  list,
  property,
  renderComponent,
  type PropertyHole,
} from './support/connect.ts';
import {
  attributeHole,
  CHECKED,
  CONTENT,
  define,
  html,
  PLACE,
  REF,
  SELECTED,
  toBrowser,
  toServer,
  VALUE,
} from './support/define.ts';
import { createHost, WAYS } from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

/** A field that the server writes as an attribute, and that the user changes. */
class EarlyField extends HTMLElement {
  #value: string | null = null;

  get value(): string {
    return this.#value ?? this.getAttribute('value') ?? '';
  }

  set value(value: string) {
    this.#value = value;
  }
}

customElements.define('early-field', EarlyField);

const TEXTAREA: PropertyHole = { ...VALUE, server: 'text' };
const UNWRITTEN: PropertyHole = { ...VALUE, server: 'nothing' };

/** A form whose listeners are on the element around the fields. */
const createForm = () => {
  const log: string[] = [];
  const model = {
    text: signal<unknown>('a'),
    isOn: signal<unknown>(false),
    note: signal<unknown>('b'),
    custom: signal<unknown>('c'),
  };
  const child = define({
    template: html`<i></i>`,
    view: () => [],
    connect() {},
    runtime() {
      log.push('child starts');
    },
  });
  const form = define<{}, {}, { form: HTMLFormElement }>({
    template: html`<form${REF}><input name="text"${VALUE}><input type="checkbox" name="isOn"${CHECKED}><textarea name="note">${TEXTAREA}</textarea><early-field name="custom"${VALUE}></early-field>${PLACE}</form>`,
    view: (_, __, use) => [
      undefined,
      model.text.value,
      model.isOn.value,
      model.note.value,
      model.custom.value,
      renderComponent(toServer(child), {}, use),
    ],
    connect(block) {
      const element = elementRef(block) as HTMLFormElement;
      property(block, VALUE, () => model.text.value);
      property(block, CHECKED, () => model.isOn.value);
      property(block, TEXTAREA, () => model.note.value);
      property(block, VALUE, () => model.custom.value);
      content(block, instance(toBrowser(child), {}));
      return { form: element };
    },
    runtime(_, __, refs) {
      log.push('form starts');

      for (const type of ['input', 'change']) {
        refs.form.addEventListener(type, ({ target }) => {
          const field = target as HTMLInputElement;
          const name = field.getAttribute('name') as keyof typeof model;
          log.push(`${type} ${name}`);
          model[name].value = name === 'isOn' ? field.checked : field.value;
        });
      }
    },
  });
  const readModel = () =>
    Object.values(model).map(({ value }): unknown => value);
  return { form, log, model, readModel };
};

const changeFields = (host: Element): void => {
  const [text, isOn, note, custom] = host.querySelector('form')!.children;
  (text as HTMLInputElement).value = 'typed';
  (isOn as HTMLInputElement).checked = true;
  (note as HTMLTextAreaElement).value = 'noted';
  (custom as EarlyField).value = 'chosen';
};

const CHANGED = ['typed', true, 'noted', 'chosen'];
const EVENTS = ['text', 'isOn', 'note', 'custom'].flatMap((name) => [
  `input ${name}`,
  `change ${name}`,
]);

describe('input before hydration', () => {
  it('should stay, and be told after every runtime', () => {
    const { form, log, readModel } = createForm();
    const host = createHost(renderToString(form.server, {}));
    changeFields(host);
    hydrate(form.browser, {}, host);
    expect(log).toEqual(['child starts', 'form starts', ...EVENTS]);
    expect(readModel()).toEqual(CHANGED);
  });

  it('should be told only for the field that differs', () => {
    const { form, log } = createForm();
    const host = createHost(renderToString(form.server, {}));
    host.querySelector('input')!.value = 'typed';
    hydrate(form.browser, {}, host);
    expect(log).toEqual([
      'child starts',
      'form starts',
      'input text',
      'change text',
    ]);
  });

  it("should give way to the model in a property that the server couldn't write", () => {
    const field = define({
      template: html`<early-field${UNWRITTEN}></early-field>`,
      view: () => [undefined],
      connect(block) {
        property(block, UNWRITTEN, () => 'model');
      },
    });
    const host = createHost(renderToString(field.server, {}));
    let events = 0;
    host.addEventListener('input', () => {
      events += 1;
    });
    const element = host.firstElementChild as EarlyField;
    element.value = 'typed';
    hydrate(field.browser, {}, host);
    expect(element.value).toBe('model');
    expect(events).toBe(0);
  });
});

const showPage = () => {
  window.dispatchEvent(new PageTransitionEvent('pageshow'));
};

const OPTION = html`<option${attributeHole('value')}${SELECTED}></option>`;
const RADIO = html`<input type="radio" name="letter"${attributeHole('value')}${CHECKED}>`;

/** One choice among `a`, `b` and `c`, whose listener reads `event.target`. */
const CHOICES = [
  {
    name: 'options',
    hole: SELECTED,
    item: OPTION,
    outer: html`<select${REF}>${CONTENT}</select>`,
    choose: (host: Element, index: number) => {
      host.querySelector('select')!.selectedIndex = index;
    },
    target: 'select',
  },
  {
    name: 'radio buttons',
    hole: CHECKED,
    item: RADIO,
    outer: html`<form${REF}>${CONTENT}</form>`,
    choose: (host: Element, index: number) => {
      host.querySelectorAll('input')[index]!.checked = true;
    },
    target: 'input',
  },
] as const;

describe.each(CHOICES)(
  'a choice among $name',
  ({ hole, item, outer, choose, target }) => {
    const letters = ['a', 'b', 'c'];

    const createChoice = () => {
      const log: string[] = [];
      const model = signal('b');
      const page = define<{}, {}, { root: HTMLElement }>({
        template: outer,
        view: () => [
          undefined,
          letters.map((letter) => ({
            template: item,
            values: [letter, letter === model.value],
          })),
        ],
        connect(block) {
          const root = elementRef(block) as HTMLElement;
          list(
            block,
            () => letters,
            (letter) => letter,
            (letter) =>
              fragment(item, (row) => {
                attribute(row, 'value', () => letter.value);
                property(row, hole, () => letter.value === model.value);
              }),
          );
          return { root };
        },
        runtime(_props, _model, { root }) {
          for (const type of ['input', 'change']) {
            root.addEventListener(type, (event) => {
              const element = event.target as HTMLInputElement;
              log.push(`${type} ${element.localName} ${element.value}`);
              model.value = element.value;
            });
          }
        },
      });
      return { page, log, model };
    };

    it('should be told only for the choice of the user, when a listener refuses it', () => {
      const { page, log } = createChoice();
      const host = createHost(renderToString(page.server, {}));
      choose(host, 0);
      host.addEventListener('change', () => {
        choose(host, 1);
      });
      hydrate(page.browser, {}, host);
      expect(log).toEqual([`input ${target} a`, `change ${target} a`]);
    });

    it.each([
      ['before', 0],
      ['after', 2],
    ])(
      "should be told once where it is now, when it is %s the model's",
      (_, index) => {
        const { page, log, model } = createChoice();
        const host = createHost(renderToString(page.server, {}));
        choose(host, index);
        hydrate(page.browser, {}, host);
        const letter = letters[index]!;
        expect(log).toEqual([
          `input ${target} ${letter}`,
          `change ${target} ${letter}`,
        ]);
        expect(model.value).toBe(letter);
      },
    );

    it.each(WAYS)('should be told at the first pageshow, %s', (_, render) => {
      const { page, log, model } = createChoice();
      const { host } = render(page, {});
      choose(host, 0);
      showPage();
      expect(log).toEqual([`input ${target} a`, `change ${target} a`]);
      expect(model.value).toBe('a');
    });
  },
);

describe.each(WAYS)('values that the browser puts back, %s', (_, render) => {
  it('should be told at the first pageshow alone', () => {
    const { form, log, readModel } = createForm();
    const { host } = render(form, {});
    log.length = 0;
    changeFields(host);
    showPage();
    expect(log).toEqual(EVENTS);
    expect(readModel()).toEqual(CHANGED);

    log.length = 0;
    host.querySelector('input')!.value = 'later';
    showPage();
    expect(log).toEqual([]);
  });

  it('should not be told when they are equal to the model', () => {
    const { form, log, model } = createForm();
    render(form, {});
    model.text.value = 'b';
    log.length = 0;
    showPage();
    expect(log).toEqual([]);
  });

  it('should not be told after the end of the mount', () => {
    const { form, log } = createForm();
    const { host, end } = render(form, {});
    const element = host.querySelector('form')!;
    log.length = 0;
    changeFields(host);
    end();
    document.body.append(element);
    showPage();
    expect(log).toEqual([]);
  });
});
