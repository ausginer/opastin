import { describe, expect, it } from 'vitest';
import { renderToString } from '../src/index.ts';
import { html, CONTENT, define } from './support/define.ts';
import { createReader, TEXT } from './support/reader.ts';

describe('renderToString', () => {
  it('should give the HTML of a component and the ones inside', () => {
    expect(
      renderToString(createReader().server, { text: TEXT, query: 'a "b"' }),
    ).toBe(
      '<main><h1>Aamu</h1><input value="a &quot;b&quot;">' +
        '<section><h2>a &quot;b&quot;</h2><small>2</small>' +
        '<li title="note" aria-current="true">Hyvää huomenta <i>Good morning</i></li>' +
        '<li title="note">Kiitos <s>None</s></li></section>' +
        '<p lang="fi">Hyvää huomenta</p></main>',
    );
  });

  it('should give the other branches', () => {
    expect(renderToString(createReader().server, { text: null })).toBe(
      '<main><h1></h1><input value=""><section><h2></h2><small></small>' +
        '<p>Loading</p></section><p lang="fi"></p></main>',
    );
  });

  it.each(['init', 'view'])('should throw the error of %s', (place) => {
    const failAt = (here: string) => {
      if (here === place) {
        throw new Error(here);
      }
    };
    const component = define({
      template: html`<p>${CONTENT}</p>`,
      init() {
        failAt('init');
        return {};
      },
      view() {
        failAt('view');
        return [1];
      },
      connect() {},
    });
    expect(() => renderToString(component.server, {})).toThrow(place);
  });
});
