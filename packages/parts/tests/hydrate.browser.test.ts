import { afterEach, describe, expect, it } from 'vitest';
import { Mismatch, renderToString } from '../src/index.ts';
import { CASES } from './support/cases.ts';
import {
  attribute,
  CONTENT,
  INPUT_VALUE,
  PLACE,
  unwritten,
} from './support/holes.ts';
import { toTemplate, type Item } from './support/item.ts';
import {
  areSameNodes,
  countElementChanges,
  createHost,
  describeNodes,
  html,
  hydrate,
  hydrateServer,
  listElements,
  parseServer,
  renderFresh,
  toLiteral,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

class OwnAttribute extends HTMLElement {
  connectedCallback(): void {
    this.tabIndex = 0;
  }
}

customElements.define('own-attribute', OwnAttribute);

/** Keeps what was written into its property. */
class CountedData extends HTMLElement {
  written: unknown[] = [];

  get data(): unknown {
    return this.written.at(-1);
  }

  set data(value: unknown) {
    this.written.push(value);
  }
}

customElements.define('counted-data', CountedData);

const BOLD = html`<b>${CONTENT}</b>`;
const bold = (text: string): Item => ({
  template: BOLD,
  values: [text],
  key: text,
});

describe('hydrate', () => {
  it.each(CASES)('should change no element for %s', (_, template, values) => {
    const item = { template, values };
    const host = parseServer(item);
    const elements = listElements(host);
    expect(
      countElementChanges(host, () => {
        hydrate(host, item);
      }),
    ).toBe(0);
    expect(areSameNodes(listElements(host), elements)).toBe(true);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(item)));
  });

  it("should give the server's element as the root", () => {
    const { host, group } = hydrateServer(bold('a'));
    expect(group.root).toBe(host.firstElementChild);
  });

  it('should hydrate an element that gives itself an attribute', () => {
    const item: Item = {
      template: html`<own-attribute${attribute('id')}>${CONTENT}</own-attribute>`,
      values: ['a', 'b'],
    };
    const { host } = hydrateServer(item);
    expect(host.innerHTML).toBe(
      '<own-attribute id="a" tabindex="0">b</own-attribute>',
    );
    expect(describeNodes(renderFresh(item).host, ['tabindex'])).toEqual(
      describeNodes(createHost('<own-attribute id="a">b</own-attribute>'), [
        'tabindex',
      ]),
    );
  });

  it('should not compare static attributes', () => {
    const host = createHost('<p class="b">x</p>');
    hydrate(host, {
      template: html`<p class="a">${CONTENT}</p>`,
      values: ['x'],
    });
    expect(host.innerHTML).toBe('<p class="b">x</p>');
  });

  it('should hydrate an element with a declarative shadow root', () => {
    const item: Item = {
      template: html`<div>a${PLACE}<b></b></div>`,
      values: ['x'],
    };
    const host = createHost();
    host.setHTMLUnsafe(
      renderToString(toTemplate(item)).replace(
        '<div>',
        '<div><template shadowrootmode="open"><slot></slot></template>',
      ),
    );
    expect(host.firstElementChild!.shadowRoot).not.toBeNull();
    const { update } = hydrate(host, item);
    update({ ...item, values: ['y'] });
    expect(host.innerHTML).toBe('<div>ay<b></b></div>');
  });

  it('should hydrate a long text, and replace all of it', () => {
    const template = html`<p>a${PLACE}${PLACE}</p>`;
    const { host, update } = hydrateServer({
      template,
      values: ['0123456789'.repeat(20_000), 'b'],
    });
    expect(host.textContent).toHaveLength(200_002);
    update({ template, values: ['x', 'c'] });
    expect(host.textContent).toBe('axc');
  });

  it('should hydrate a long text of the template', () => {
    const text = 'x'.repeat(200_000);
    const template = toLiteral([`<p>${text}`, `${text}</p>`], PLACE);
    const { host, update } = hydrateServer({ template, values: ['b'] });
    update({ template, values: ['c'] });
    expect(host.textContent).toBe(`${text}c${text}`);
  });
});

describe('Mismatch', () => {
  const template = html`<i${unwritten('data')}></i><p${attribute('title')}>a${PLACE}<b></b><!--c--></p>d${PLACE}`;
  const values = [5, 't', 'x', 'y'];
  const empty = [5, 't', null, 'y'];
  const list = [5, 't', [bold('1'), bold('2')], 'y'];
  const group = [5, 't', bold('1'), 'y'];

  it.each([
    [
      'a text of the template is another one',
      values,
      '<i></i><p title="t">bx<b></b><!--c--></p>dy',
    ],
    [
      'a text of a place is another one',
      values,
      '<i></i><p title="t">az<b></b><!--c--></p>dy',
    ],
    ['a text is shorter', values, '<i></i><p title="t">a<b></b><!--c--></p>dy'],
    [
      'a text is longer',
      values,
      '<i></i><p title="t">axz<b></b><!--c--></p>dy',
    ],
    [
      'a text is where nothing should be',
      empty,
      '<i></i><p title="t">ax<b></b><!--c--></p>dy',
    ],
    [
      'an element has another name',
      values,
      '<i></i><p title="t">ax<u></u><!--c--></p>dy',
    ],
    ['an element is missing', values, '<i></i><p title="t">ax<!--c--></p>dy'],
    [
      'an element is where nothing should be',
      empty,
      '<i></i><p title="t">a<i></i><b></b><!--c--></p>dy',
    ],
    [
      'an element has a child too many',
      values,
      '<i></i><p title="t">ax<b><i></i></b><!--c--></p>dy',
    ],
    [
      'an element has a last child too many',
      values,
      '<i></i><p title="t">ax<b></b><!--c--><i></i></p>dy',
    ],
    ['a comment is missing', values, '<i></i><p title="t">ax<b></b></p>dy'],
    [
      'a row is missing',
      list,
      '<i></i><p title="t">a<b>1</b><b></b><!--c--></p>dy',
    ],
    [
      'there is a row too many',
      list,
      '<i></i><p title="t">a<b>1</b><b>2</b><b>3</b><b></b><!--c--></p>dy',
    ],
    ['a template is missing', group, '<i></i><p title="t">a<!--c--></p>dy'],
    [
      'the last root is missing',
      values,
      '<i></i><p title="t">ax<b></b><!--c--></p>d',
    ],
    [
      'there is a root too many',
      values,
      '<i></i><p title="t">ax<b></b><!--c--></p>dy<i></i>',
    ],
  ])('should be thrown when %s', (_, current, server) => {
    const host = createHost(server);
    const before = host.innerHTML;
    const changes = countElementChanges(host, () => {
      expect(() => hydrate(host, { template, values: current })).toThrow(
        Mismatch,
      );
    });
    expect(changes).toBe(0);
    expect(host.innerHTML.replaceAll('<!---->', '')).toBe(before);
    expect(host.querySelector('i')).not.toHaveProperty('data');
  });

  it('should name what was expected and found', () => {
    const { differences } = hydrate(createHost('<i></i>'), bold('a'));
    expect(differences).toMatchObject([
      { kind: 'remade', reason: { message: 'Expected <b>, found I' } },
    ]);
  });
});

describe('another value of the server', () => {
  const template = html`<section><p${attribute('title')}>${CONTENT}</p><hr></section>`;

  it.each([
    ['another attribute', ['t', 'a'], '<p title="u">a</p>'],
    ['a missing attribute', ['t', 'a'], '<p>a</p>'],
    ['an attribute too many', [null, 'a'], '<p title="t">a</p>'],
    ['another text', ['t', 'a'], '<p title="t">b</p>'],
    ['a longer text', ['t', 'a'], '<p title="t">ab</p>'],
    ['a missing text', ['t', 'a'], '<p title="t"></p>'],
    ['a text too many', ['t', null], '<p title="t">a</p>'],
  ])('should be corrected in the same element for %s', (_, values, server) => {
    const host = createHost(`<section>${server}<hr></section>`);
    const elements = listElements(host);
    const item = { template, values };
    const { differences, update } = hydrate(host, item);
    expect(areSameNodes(listElements(host), elements)).toBe(true);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(item)));
    expect(differences).toEqual([
      {
        kind: 'corrected',
        element: host.querySelector('p'),
        reason: expect.any(Mismatch),
      },
    ]);

    const next = { template, values: ['v', 'c'] };
    update(next);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(next)));
  });
});

describe('another element of the server', () => {
  const list = html`<section><h2>${CONTENT}</h2><ul>a${PLACE}c</ul></section>`;
  const create = (...keys: readonly string[]): Item => ({
    template: list,
    values: ['title', keys.map(bold)],
  });

  it('should cost only the row that it is in', () => {
    const host = createHost(
      '<section><h2>title</h2><ul>a<b>1</b><b>2<i></i></b><b>3</b>c</ul></section>',
    );
    const before = listElements(host);
    const item = create('1', '2', '3');
    const { differences } = hydrate(host, item);
    const after = listElements(host);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(item)));
    expect(after.map((element) => before.includes(element))).toEqual([
      true,
      true,
      true,
      true,
      false,
      true,
    ]);
    expect(differences).toMatchObject([{ kind: 'remade', element: after[4] }]);
  });

  it('should cost the template around the list when a row is missing', () => {
    const outer = html`<main><h1></h1>${PLACE}</main>`;
    const item = { template: outer, values: [create('1', '2')] };
    const host = createHost(
      '<main><h1></h1><section><h2>title</h2><ul>a<b>1</b>c</ul></section></main>',
    );
    const [main, heading] = listElements(host);
    const { differences } = hydrate(host, item);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(item)));
    expect(areSameNodes(listElements(host).slice(0, 2), [main, heading])).toBe(
      true,
    );
    expect(differences).toMatchObject([
      { kind: 'remade', element: host.querySelector('section') },
    ]);
  });

  it('should put nothing into the element that it drops', () => {
    const template = html`<counted-data${unwritten('data')}>${CONTENT}</counted-data>`;
    const createCard = (text: string): Item => ({
      template,
      values: [text, text],
      key: text,
    });
    const item = {
      template: html`${PLACE}`,
      values: [['1', '2', '3'].map(createCard)],
    };
    const host = parseServer(item);
    const old = host.children[1] as CountedData;
    old.append(document.createElement('i'));
    hydrate(host, item);
    expect(
      Array.from(host.children, (element) => (element as CountedData).written),
    ).toEqual([['1'], ['2'], ['3']]);
    expect(old.isConnected).toBe(false);
    expect(old.written).toEqual([]);
  });
});

describe('what the user typed in a row', () => {
  const row = html`<li><b>${CONTENT}</b><input${INPUT_VALUE}></li>`;
  const list = html`<main><input${INPUT_VALUE}><ul>${CONTENT}</ul></main>`;
  const create = (...names: readonly string[]): Item => ({
    template: list,
    values: [
      '',
      names.map((name) => ({ template: row, values: [name, ''], key: name })),
    ],
  });

  it('should not get to another row when the rows are shifted', () => {
    const host = parseServer(create('b', 'c', 'd'));
    const before = listElements(host);
    const fields = [...host.querySelectorAll('input')];
    fields[0]!.value = 'search';
    fields[1]!.value = 'about b';
    const { differences } = hydrate(host, create('a', 'b', 'c'));
    expect(areSameNodes(listElements(host), before)).toBe(true);
    expect(host.textContent).toBe('abc');
    expect(fields.map(({ value }) => value)).toEqual(['search', '', '', '']);
    expect(differences.map(({ kind }) => kind)).toEqual([
      'kept',
      'corrected',
      'replaced',
      'corrected',
      'corrected',
    ]);
  });

  it('should stay in a row that is the same', () => {
    const host = parseServer(create('a', 'x'));
    const [, first, second] = host.querySelectorAll('input');
    first!.value = 'about a';
    second!.value = 'about x';
    hydrate(host, create('a', 'b'));
    expect([first!.value, second!.value]).toEqual(['about a', '']);
  });
});
