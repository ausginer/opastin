import { afterEach, describe, expect, it } from 'vitest';
import type { Template } from '../src/index.ts';
import { attribute, CONTENT, PLACE, TEXTAREA_VALUE } from './support/holes.ts';
import {
  describeNodes,
  html,
  hydrateServer,
  parseServer,
  renderFresh,
} from './support/page.ts';

afterEach(() => {
  document.body.replaceChildren();
});

const SPECIAL = [
  ['an ampersand', '&amp;'],
  ['a less-than sign', 'a<b>c'],
  ['a greater-than sign', 'a>b'],
  ['a quotation mark', 'a"b'],
  ['a carriage return', 'a\rb'],
  ['a carriage return and a line feed', 'a\r\nb'],
  ['a line feed', '\na\nb'],
] as const;

describe('a text that the server wrote', () => {
  it.each(SPECIAL)('should be read back with %s', (_, text) => {
    const host = parseServer({
      template: html`<p>${CONTENT}</p>`,
      values: [text],
    });
    expect(host.firstElementChild!.textContent).toBe(text);
  });
});

describe('an attribute that the server wrote', () => {
  it.each(SPECIAL)('should be read back with %s', (_, text) => {
    const host = parseServer({
      template: html`<p${attribute('title')}></p>`,
      values: [text],
    });
    expect(host.firstElementChild!.getAttribute('title')).toBe(text);
  });
});

describe('a line feed that opens an element', () => {
  const inPre = html`<pre class="a>b"${attribute('title')}>${CONTENT}</pre>`;
  const values = ['<pre>', '\n\na'];

  it.each(['pre', 'listing'])('should be read back from %s', (name) => {
    const template: Template = {
      chunks: [`<${name}>`, `</${name}>`],
      holes: [CONTENT],
    };
    const host = parseServer({ template, values: ['\na'] });
    expect(host.firstElementChild!.textContent).toBe('\na');
  });

  it('should be read back from textarea', () => {
    const host = parseServer({
      template: html`<textarea>${TEXTAREA_VALUE}</textarea>`,
      values: ['\na'],
    });
    expect(host.querySelector('textarea')!.value).toBe('\na');
  });

  it('should be read back after attributes', () => {
    const host = parseServer({ template: inPre, values });
    expect(host.firstElementChild!.textContent).toBe('\n\na');
  });

  it.each(['textarea', 'title'])(
    'should be read back after a text like a start tag in %s',
    (name) => {
      const host = parseServer({
        template: {
          chunks: [`<${name}>&lt;pre&gt;`, `</${name}>`],
          holes: [PLACE],
        },
        values: ['\na'],
      });
      expect(host.firstElementChild!.textContent).toBe('<pre>\na');
    },
  );

  it('should hydrate', () => {
    const { host } = hydrateServer({ template: inPre, values });
    expect(host.firstElementChild!.textContent).toBe('\n\na');
  });

  it('should be read back from a template after an empty place', () => {
    const host = parseServer({
      template: html`<pre>${PLACE}${PLACE}</pre>`,
      values: ['', { template: html`${PLACE}<b></b>`, values: ['\na'] }],
    });
    expect(host.firstElementChild!.textContent).toBe('\na');
  });

  it('should be read back from the static HTML after an empty place', () => {
    const item = { template: html`<pre>${PLACE}\na</pre>`, values: [null] };
    expect(describeNodes(parseServer(item))).toEqual(
      describeNodes(renderFresh(item).host),
    );
    expect(parseServer(item).firstElementChild!.textContent).toBe('\na');
  });
});
