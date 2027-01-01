import { afterEach, describe, expect, it } from 'vitest';
import {
  attribute,
  CHECKED,
  INPUT_VALUE,
  TEXTAREA_VALUE,
  unwritten,
  type PropertyKind,
} from './support/holes.ts';
import type { Item } from './support/item.ts';
import {
  html,
  hydrate,
  hydrateServer,
  parseServer,
  renderFresh,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

/** Follows its attribute until a script writes the property. */
class UserValue extends HTMLElement {
  writes = 0;
  #value: string | null = null;

  get value(): string {
    return this.#value ?? this.getAttribute('value') ?? '';
  }

  set value(value: string) {
    this.writes += 1;
    this.#value = value;
  }

  type(value: string): void {
    this.#value = value;
  }
}

customElements.define('user-value', UserValue);

const INPUT = html`<input${INPUT_VALUE}>`;
const TEXTAREA = html`<textarea>${TEXTAREA_VALUE}</textarea>`;
const CUSTOM = html`<user-value${INPUT_VALUE}></user-value>`;

describe('a property that the user changed before hydration', () => {
  it.each([
    ['input', INPUT],
    ['textarea', TEXTAREA],
  ] as const)(
    'should keep the text of %s and be reported',
    (name, template) => {
      const item: Item = { template, values: ['server'] };
      const host = parseServer(item);
      const field = host.querySelector(name)!;
      field.value = 'typed';
      const { log } = hydrate(host, item);
      expect(field.value).toBe('typed');
      expect(log.changed).toEqual(['value']);
    },
  );

  it('should keep a checked box and be reported', () => {
    const item: Item = {
      template: html`<input type="checkbox"${CHECKED}>`,
      values: [false],
    };
    const host = parseServer(item);
    const box = host.querySelector('input')!;
    box.click();
    const { log } = hydrate(host, item);
    expect(box.checked).toBe(true);
    expect(log.changed).toEqual(['checked']);
  });

  it('should keep the value of a custom element and be reported', () => {
    const item: Item = { template: CUSTOM, values: ['server'] };
    const host = parseServer(item);
    const element = host.querySelector<UserValue>('user-value')!;
    element.type('typed');
    const { log } = hydrate(host, item);
    expect(element.value).toBe('typed');
    expect(log.changed).toEqual(['value']);
  });

  it('should not be reported when the user changed nothing', () => {
    for (const template of [INPUT, TEXTAREA, CUSTOM]) {
      expect(
        hydrateServer({ template, values: ['server'] }).log.changed,
      ).toEqual([]);
    }
  });
});

describe('a property that the server wrote', () => {
  it.each([
    ['input', INPUT],
    ['user-value', CUSTOM],
  ])(
    'should still follow the attribute of %s after hydration',
    (name, template) => {
      const { host } = hydrateServer({ template, values: ['a'] });
      const field = host.querySelector<HTMLInputElement>(name)!;
      field.setAttribute('value', 'b');
      expect(field.value).toBe('b');
    },
  );

  it('should still follow the text of a textarea after hydration', () => {
    const { host } = hydrateServer({ template: TEXTAREA, values: ['a'] });
    const field = host.querySelector('textarea')!;
    field.textContent = 'b';
    expect(field.value).toBe('b');
  });
});

describe('a property that the user cannot change', () => {
  const COUNT: PropertyKind = {
    kind: 'property',
    name: 'count',
    attribute: 'count',
  };
  const NOTE: PropertyKind = { kind: 'property', name: 'note', text: true };
  const AS_ATTRIBUTE = html`<i${unwritten('data')}></i><b${COUNT}></b>`;
  const AS_TEXT = html`<i${unwritten('data')}></i><b>${NOTE}</b>`;

  it.each([
    ['another attribute', AS_ATTRIBUTE, 3, 5],
    ['a missing attribute', AS_ATTRIBUTE, null, 5],
    ['an attribute where none should be', AS_ATTRIBUTE, 3, false],
    ['another text', AS_TEXT, 'old', 'new'],
    ['a longer text', AS_TEXT, 'old', 'ol'],
    ['a missing text', AS_TEXT, '', 'new'],
    ['a text where none should be', AS_TEXT, 'old', null],
  ])('should be corrected with %s', (_, template, server, value) => {
    const host = parseServer({ template, values: [1, server] });
    const elements = [...host.children];
    const { differences } = hydrate(host, { template, values: [1, value] });
    const element = host.querySelector('b')!;
    expect(Reflect.get(element, template === AS_TEXT ? 'note' : 'count')).toBe(
      value,
    );
    expect(host.innerHTML.replaceAll(/data="[^"]*"/gu, '')).toBe(
      parseServer({ template, values: [1, value] }).innerHTML,
    );
    expect([...host.children]).toEqual(elements);
    expect(differences).toMatchObject([{ kind: 'corrected', element }]);
  });

  it.each([
    ['attribute', AS_ATTRIBUTE, 3],
    ['left-out attribute', AS_ATTRIBUTE, false],
    ['text', AS_TEXT, '<a>'],
    ['empty text', AS_TEXT, ''],
  ])('should hydrate with the same %s', (_, template, value) => {
    const item: Item = { template, values: [1, value] };
    const host = parseServer(item);
    const before = host.innerHTML;
    const { log } = hydrate(host, item);
    expect(host.innerHTML).toBe(before);
    expect(log.changed).toEqual([]);
  });
});

describe('a value that its element limits', () => {
  const template = html`<input type="range"${attribute('min')}${attribute('max')}${attribute('step')}${INPUT_VALUE}>`;
  const LOW: Item = { template, values: [0, 50, 5, '45'] };
  const HIGH: Item = { template, values: [120, 200, 20, '160'] };

  it.each([
    ['fresh', renderFresh],
    ['hydrated', hydrateServer],
  ])('should fit the limits that come before it when %s', (_, render) => {
    const { host, update, log } = render(HIGH);
    const field = host.querySelector('input')!;
    expect(field.value).toBe('160');
    expect(log.changed).toEqual([]);

    // Neither value fits the other limits.
    update(LOW);
    expect(field.value).toBe('45');
    update(HIGH);
    expect(field.value).toBe('160');
  });
});

describe('a property that the element writes into its attribute', () => {
  it('should keep the change of the user and be reported', () => {
    const item: Item = {
      template: html`<details${{ ...CHECKED, name: 'open', attribute: 'open' }}><summary>a</summary></details>`,
      values: [false],
    };
    const host = parseServer(item);
    const details = host.querySelector('details')!;
    details.querySelector('summary')!.click();
    expect(details.hasAttribute('open')).toBe(true);
    const { log } = hydrate(host, item);
    expect(details.open).toBe(true);
    expect(log.changed).toEqual(['open']);
  });
});

describe('a property that the server left out', () => {
  it('should be set by hydration', () => {
    const { host } = hydrateServer({
      template: html`<i${unwritten('data')}></i>`,
      values: [5],
    });
    expect(host.firstElementChild).toHaveProperty('data', 5);
  });

  it('should be set by hydration when the user can change it', () => {
    const hole: PropertyKind = { ...unwritten('value'), editable: true };
    const { host } = hydrateServer({
      template: html`<user-value${hole}></user-value>`,
      values: ['a'],
    });
    expect(host.querySelector<UserValue>('user-value')!.value).toBe('a');
  });
});

describe('PropertyPart', () => {
  it.each([
    ['input', INPUT],
    ['textarea', TEXTAREA],
  ] as const)(
    'should write the old value to %s after an edit',
    (name, template) => {
      const item: Item = { template, values: ['a'] };

      for (const { host, update } of [renderFresh(item), hydrateServer(item)]) {
        const field = host.querySelector(name)!;
        field.value = 'typed';
        update(item);
        expect(field.value).toBe('a');
      }
    },
  );

  it('should not write a value that the element has', () => {
    const { host, update } = hydrateServer({
      template: CUSTOM,
      values: ['a'],
    });
    const element = host.querySelector<UserValue>('user-value')!;
    element.type('b');
    update({ template: CUSTOM, values: ['b'] });
    expect(element.writes).toBe(0);
  });

  it('should not write the last value of another property again', () => {
    const template = html`<user-value${{ ...INPUT_VALUE, editable: false }}></user-value>`;
    const { host, update } = renderFresh({ template, values: ['a'] });
    update({ template, values: ['a'] });
    expect(host.querySelector<UserValue>('user-value')!.writes).toBe(1);
  });
});
