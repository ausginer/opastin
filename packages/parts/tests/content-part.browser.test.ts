import { afterEach, describe, expect, it } from 'vitest';
import {
  ContentPart,
  FreshNodes,
  type Content,
  type Group,
} from '../src/index.ts';
import { attribute, CONTENT, PLACE } from './support/holes.ts';
import {
  createLog,
  Instance,
  type Item,
  type Value,
} from './support/instance.ts';
import {
  areSameNodes,
  countComments,
  createHost,
  describeNodes,
  html,
  hydrateServer,
  parseServer,
  renderFresh,
  type Rendered,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

class FallbackSlot extends HTMLElement {
  readonly slotElement: HTMLSlotElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.innerHTML = '<slot><b>fallback</b></slot>';
    this.slotElement = root.querySelector('slot')!;
  }
}

customElements.define('fallback-slot', FallbackSlot);

const one: Item = { template: html`<b>${CONTENT}</b>`, values: ['one'] };
const several: Item = {
  template: html`<i>${CONTENT}</i>, <u>${CONTENT}</u>`,
  values: ['x', 'y'],
};
// The ends of these roots are places, so they change after the group is made.
const places: Item = {
  template: html`${PLACE}<s></s>${PLACE}`,
  values: [several, null],
};

const KINDS: ReadonlyArray<readonly [string, Value]> = [
  ['nothing', null],
  ['an empty string', ''],
  ['a text', 'text'],
  ['another text', 'other'],
  ['one root', one],
  ['several roots', several],
  ['places as roots', places],
];
const PAIRS = KINDS.flatMap(([from, before]) =>
  KINDS.filter(([to]) => to !== from).map(
    ([to, after]) => [from, to, before, after] as const,
  ),
);

const AMONG_NODES = html`<p>a${PLACE}<br>${PLACE}</p>`;
const AS_CONTENT = html`<p>${CONTENT}</p>`;

const among = (value: Value): Item => ({
  template: AMONG_NODES,
  values: [value, value],
});
const asContent = (value: Value): Item => ({
  template: AS_CONTENT,
  values: [value],
});

describe('ContentPart', () => {
  describe.each([
    ['among nodes', among],
    ['as the whole content', asContent],
  ])('%s', (_, create) => {
    it.each(PAIRS)('should change from %s to %s and back', (...pair) => {
      const [, , before, after] = pair;
      const { host, instance } = renderFresh(create(before));

      for (const value of [after, before]) {
        instance.update(create(value));
        expect(describeNodes(host)).toEqual(
          describeNodes(parseServer(create(value))),
        );
      }
    });

    it.each(PAIRS)('should hydrate %s and change to %s', (...pair) => {
      const [, , before, after] = pair;
      const { host, instance } = hydrateServer(create(before));
      expect(describeNodes(host)).toEqual(
        describeNodes(parseServer(create(before))),
      );
      instance.update(create(after));
      expect(describeNodes(host)).toEqual(
        describeNodes(parseServer(create(after))),
      );
    });
  });

  it('should remove roots that changed after they were inserted', () => {
    const { host, instance } = renderFresh(among(places));
    instance.update(among({ ...places, values: [null, several] }));
    instance.update(among({ ...places, values: ['a', one] }));
    instance.update(among('text'));
    expect(describeNodes(host)).toEqual(
      describeNodes(parseServer(among('text'))),
    );
  });

  it('should keep the nodes of a template whose values change', () => {
    const { host, instance } = renderFresh(among(one));
    const element = host.querySelector('b');
    instance.update(among({ ...one, values: ['two'] }));
    expect(host.querySelector('b')).toBe(element);
    expect(element!.textContent).toBe('two');
  });
});

describe('a template that throws while it is made', () => {
  it.each(KINDS)('should leave %s in the place', (_, value) => {
    const host = createHost();
    const nodes = new FreshNodes(html`<p>a${PLACE}b</p>`);
    const part = new ContentPart(nodes.place());
    host.append(nodes.root);
    const show = (next: Value): Content =>
      typeof next === 'object' && next !== null
        ? () => new Instance(next as Item, createLog())
        : next;
    part.write(show(value));
    const before = [...host.firstElementChild!.childNodes];
    let isBroken = true;
    const create = (): Group => {
      if (isBroken) {
        throw new RangeError('broken');
      }

      return new Instance(one, createLog());
    };

    expect(() => {
      part.write(create);
    }).toThrow(RangeError);
    expect(areSameNodes([...host.firstElementChild!.childNodes], before)).toBe(
      true,
    );

    part.write('next');
    expect(host.textContent).toBe('anextb');
    part.write(null);
    expect(() => {
      part.write(create);
    }).toThrow(RangeError);

    isBroken = false;
    part.write(create);
    expect(host.innerHTML).toBe('<p>a<b>one</b>b</p>');
  });
});

describe('an empty place in a slot', () => {
  const template = html`<fallback-slot${attribute('id')}>${CONTENT}</fallback-slot>`;
  const amongSlotted = html`<fallback-slot${attribute('id')}>${PLACE}${PLACE}</fallback-slot>`;
  const empty: Item = { template, values: ['a', null] };
  const emptyPlaces: Item = { template: amongSlotted, values: ['a', null, ''] };

  const expectFallback = ({ host }: Rendered): void => {
    const element = host.querySelector<FallbackSlot>('fallback-slot')!;
    expect(element.slotElement.assignedNodes()).toEqual([]);
    expect(element.slotElement.querySelector('b')!.checkVisibility()).toBe(
      true,
    );
    expect(element.matches(':empty')).toBe(true);
  };

  it.each([
    ['the content', empty],
    ['places', emptyPlaces],
  ])('should show the fallback after hydration of %s', (_, item) => {
    expectFallback(hydrateServer(item));
  });

  it.each([
    ['the content', empty],
    ['places', emptyPlaces],
  ])('should show the fallback in fresh nodes of %s', (_, item) => {
    expectFallback(renderFresh(item));
  });

  it.each([
    ['nothing', null],
    ['an empty string', ''],
  ])('should show the fallback after an update to %s', (_, value) => {
    for (const rendered of [
      renderFresh({ template, values: ['a', 'text'] }),
      hydrateServer({ template, values: ['a', 'text'] }),
      renderFresh({ template, values: ['a', one] }),
    ]) {
      rendered.instance.update({ template, values: ['a', value] });
      expectFallback(rendered);
    }
  });

  it('should show the fallback after an update of places', () => {
    const rendered = renderFresh({
      template: amongSlotted,
      values: ['a', 'x', one],
    });
    rendered.instance.update(emptyPlaces);
    expectFallback(rendered);
  });
});

describe('a comment', () => {
  it('should be only in an empty place', () => {
    const { host, instance } = hydrateServer(among(null));
    expect(countComments(host)).toBe(2);
    instance.update(among('a'));
    expect(countComments(host)).toBe(0);
  });
});

describe('a template that is removed', () => {
  it('should tell its creator once when a text replaces it', () => {
    const { instance, log } = renderFresh(asContent(one));
    instance.update(asContent('a'));
    instance.update(asContent('b'));
    expect(log.disposed).toEqual([one]);
  });

  it('should tell its creator once when another template replaces it', () => {
    const { instance, log } = hydrateServer(asContent(one));
    instance.update(asContent(several));
    expect(log.disposed).toEqual([one]);
  });

  it('should tell the creators of the groups inside once', () => {
    const outer: Item = { template: AS_CONTENT, values: [one] };
    const { instance, log } = renderFresh(asContent(outer));
    instance.update(asContent(null));
    expect(log.disposed).toEqual([outer, one]);
  });
});
