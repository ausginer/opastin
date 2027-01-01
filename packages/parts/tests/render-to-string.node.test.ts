import { describe, expect, it } from 'vitest';
import { renderToString as renderTemplate } from '../src/index.ts';
import {
  attribute,
  CHECKED,
  CONTENT,
  INPUT_VALUE,
  PLACE,
  REF,
  TEXTAREA_VALUE,
  unwritten,
} from './support/holes.ts';
import { toTemplate, type Item, type Literal } from './support/item.ts';

const BOLD: Literal = { chunks: ['<b>', '</b>'], holes: [CONTENT] };
const PAIR: Literal = {
  chunks: ['<dt>', '</dt><dd>', '</dd>'],
  holes: [CONTENT, CONTENT],
};
const PARAGRAPH: Literal = { chunks: ['<p>a', 'b</p>'], holes: [PLACE] };

function renderToString(item: Item): string {
  return renderTemplate(toTemplate(item));
}

function renderAttribute(value: unknown): string {
  return renderToString({
    template: { chunks: ['<i', '></i>'], holes: [attribute('title')] },
    values: [value],
  });
}

describe('renderToString', () => {
  it('should write an attribute with its value', () => {
    expect(renderAttribute('x')).toBe('<i title="x"></i>');
  });

  it('should write zero as an attribute', () => {
    expect(renderAttribute(0)).toBe('<i title="0"></i>');
  });

  it('should write true as an empty attribute', () => {
    expect(renderAttribute(true)).toBe('<i title=""></i>');
  });

  it.each([false, null, undefined])(
    'should leave out an attribute whose value is %s',
    (value) => {
      expect(renderAttribute(value)).toBe('<i></i>');
    },
  );

  it('should write a property as its attribute', () => {
    expect(
      renderToString({
        template: {
          chunks: ['<input type="checkbox"', '', '>'],
          holes: [INPUT_VALUE, CHECKED],
        },
        values: ['x', true],
      }),
    ).toBe('<input type="checkbox" value="x" checked="">');
  });

  it('should write a property as the text of its element', () => {
    expect(
      renderToString({
        template: {
          chunks: ['<textarea>', '</textarea>'],
          holes: [TEXTAREA_VALUE],
        },
        values: ['x<y'],
      }),
    ).toBe('<textarea>x&lt;y</textarea>');
  });

  it('should write nothing for a property that HTML cannot express', () => {
    expect(
      renderToString({
        template: { chunks: ['<x-a', '></x-a>'], holes: [unwritten('data')] },
        values: [{ a: 1 }],
      }),
    ).toBe('<x-a></x-a>');
  });

  it('should write nothing for a reference', () => {
    expect(
      renderToString({
        template: { chunks: ['<i', '></i>'], holes: [REF] },
        values: [undefined],
      }),
    ).toBe('<i></i>');
  });

  it('should write the text of an element', () => {
    expect(renderToString({ template: BOLD, values: ['x'] })).toBe('<b>x</b>');
  });

  it('should write a text among other nodes without a marker', () => {
    expect(renderToString({ template: PARAGRAPH, values: [7] })).toBe(
      '<p>a7b</p>',
    );
  });

  it.each([null, undefined, true, false, ''])(
    'should write nothing for an empty place with %s',
    (value) => {
      expect(renderToString({ template: PARAGRAPH, values: [value] })).toBe(
        '<p>ab</p>',
      );
    },
  );

  it('should write a template in a place', () => {
    expect(
      renderToString({
        template: PARAGRAPH,
        values: [{ template: BOLD, values: ['x'] }],
      }),
    ).toBe('<p>a<b>x</b>b</p>');
  });

  it('should write a template with several roots', () => {
    expect(
      renderToString({
        template: { chunks: ['<dl>', '</dl>'], holes: [CONTENT] },
        values: [{ template: PAIR, values: ['x', 'y'] }],
      }),
    ).toBe('<dl><dt>x</dt><dd>y</dd></dl>');
  });

  it('should write the rows of a list', () => {
    expect(
      renderToString({
        template: PARAGRAPH,
        values: [
          [
            { template: BOLD, values: ['x'] },
            { template: BOLD, values: ['y'] },
          ],
        ],
      }),
    ).toBe('<p>a<b>x</b><b>y</b>b</p>');
  });

  it.each([
    ['<pre>', '<pre>\n\na</pre>'],
    ['<pre/>', '<pre/>\n\na</pre>'],
    ['<PRE class="a>b">', '<PRE class="a>b">\n\na</pre>'],
    ['<i title="<pre ">', '<i title="<pre ">\na</pre>'],
    ['<pre><i>', '<pre><i>\na</pre>'],
    ['<pre>b', '<pre>b\na</pre>'],
  ])(
    'should write the first line feed for the parser after %s',
    (start, html) => {
      expect(
        renderToString({
          template: { chunks: [start, '</pre>'], holes: [CONTENT] },
          values: ['\na'],
        }),
      ).toBe(html);
    },
  );

  it('should find the start tag before empty places and templates', () => {
    const empty: Literal = { chunks: ['', '', ''], holes: [PLACE, PLACE] };
    expect(
      renderToString({
        template: {
          chunks: ['<pre', ' id="b"', '>', '', '\nc</pre>'],
          holes: [attribute('title'), REF, PLACE, PLACE],
        },
        values: [
          '>',
          undefined,
          [],
          [
            { template: empty, values: [null, ''] },
            { template: empty, values: ['', '\na'] },
          ],
        ],
      }),
    ).toBe('<pre title="&gt;" id="b">\n\na\nc</pre>');
  });

  it.each([
    ['after each hole', '\n</li>', 'text'],
    ['at the start of each value', '</li>', '\ntext'],
  ])('should take linear time with a line feed %s', (_, end, text) => {
    const measure = (chunk: string, value: string): number => {
      const template: Literal = { chunks: ['<li>', chunk], holes: [PLACE] };
      const content = {
        template: { chunks: ['<ul>', '</ul>'], holes: [CONTENT] },
        values: [
          Array.from({ length: 16_000 }, () => ({ template, values: [value] })),
        ],
      };
      const times = Array.from({ length: 5 }, () => {
        const start = performance.now();
        renderToString(content);
        return performance.now() - start;
      });
      return Math.min(...times);
    };

    expect(measure(end, text)).toBeLessThan(10 * measure('</li>', 'text'));
  });

  it('should escape a text', () => {
    expect(renderToString({ template: BOLD, values: ['&<>"\r\n'] })).toBe(
      '<b>&amp;&lt;&gt;&quot;&#13;\n</b>',
    );
  });

  it('should escape an attribute', () => {
    expect(renderAttribute('&<>"\r\n')).toBe(
      '<i title="&amp;&lt;&gt;&quot;&#13;\n"></i>',
    );
  });
});
