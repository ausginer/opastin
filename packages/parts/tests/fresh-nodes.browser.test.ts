import { afterEach, describe, expect, it } from 'vitest';
import { CASES } from './support/cases.ts';
import { attribute, CONTENT, REF, unwritten } from './support/holes.ts';
import {
  describeNodes,
  html,
  parseServer,
  renderFresh,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

class FreshAccessor extends HTMLElement {
  written: unknown[] = [];

  get data(): unknown {
    return this.written.at(-1);
  }

  set data(value: unknown) {
    this.written.push(value);
  }
}

customElements.define('fresh-accessor', FreshAccessor);

describe('FreshNodes', () => {
  it.each(CASES)(
    "should equal the server's HTML for %s",
    (_, template, values) => {
      const item = { template, values };
      expect(describeNodes(renderFresh(item).host)).toEqual(
        describeNodes(parseServer(item)),
      );
    },
  );

  it('should give a static attribute the namespace that it has in an svg', () => {
    const item = {
      template: html`<svg><use${attribute('class')} xlink:href="#a"></use></svg>`,
      values: ['b'],
    };
    const { host } = renderFresh(item);
    expect(describeNodes(host)).toEqual(describeNodes(parseServer(item)));
    expect(
      host
        .querySelector('use')!
        .getAttributeNS('http://www.w3.org/1999/xlink', 'href'),
    ).toBe('#a');
  });

  it('should give the element of a reference', () => {
    const { host, instance } = renderFresh({
      template: html`<p><i></i><b${REF}></b></p>`,
      values: [undefined],
    });
    expect(instance.refs).toEqual([host.querySelector('b')]);
  });

  it('should upgrade a custom element before a write', () => {
    const { host } = renderFresh({
      template: html`<p><fresh-accessor${unwritten('data')}></fresh-accessor></p>`,
      values: [5],
    });
    expect(
      host.querySelector<FreshAccessor>('fresh-accessor')!.written,
    ).toEqual([5]);
  });

  it('should upgrade a custom element in a new row', () => {
    const template = html`<p>${CONTENT}</p>`;
    const element = html`<fresh-accessor${unwritten('data')}></fresh-accessor>`;
    const { host, instance } = renderFresh({ template, values: [[]] });
    instance.update({
      template,
      values: [[{ template: element, values: [5], key: 1 }]],
    });
    expect(
      host.querySelector<FreshAccessor>('fresh-accessor')!.written,
    ).toEqual([5]);
  });
});
