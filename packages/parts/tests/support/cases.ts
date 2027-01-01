import type { Template } from '../../src/index.ts';
import {
  attribute,
  CHECKED,
  CONTENT,
  INPUT_VALUE,
  PLACE,
  TEXTAREA_VALUE,
} from './holes.ts';
import type { Item, Value } from './instance.ts';
import { html } from './page.ts';

const BOLD = html`<b>${CONTENT}</b>`;
const PAIR = html`<i>${CONTENT}</i>, <u>${CONTENT}</u>`;
const bold = (text: Value): Item => ({ template: BOLD, values: [text] });
const row = (key: number): Item => ({ ...bold(key), key });

/** A template with values for each kind of hole and of content. */
export const CASES: ReadonlyArray<
  readonly [string, Template, readonly unknown[]]
> = [
  [
    'attributes of neighbors',
    html`<i${attribute('id')}></i><i${attribute('id')}${attribute('lang')}></i>`,
    ['a', 'b', 'c'],
  ],
  ['an attribute that is left out', html`<i${attribute('id')}></i>`, [false]],
  [
    'properties of form elements',
    html`<input${INPUT_VALUE}><input type="checkbox"${CHECKED}><textarea>${TEXTAREA_VALUE}</textarea>`,
    ['a', true, '\nb'],
  ],
  [
    'the contents of neighbors',
    html`<i>${CONTENT}</i><b>${CONTENT}</b>`,
    [1, 2],
  ],
  [
    'texts among nodes',
    html`<p>a${PLACE}<i></i>${PLACE}b${PLACE}</p>`,
    [1, 2, 3],
  ],
  ['texts beside each other', html`<p>${PLACE}${PLACE}</p>`, ['a', 'b']],
  ['texts in title', html`<title>a${PLACE}b${PLACE}c</title>`, ['<1>', 2]],
  ['the content of title', html`<title>${CONTENT}</title>`, ['a&b']],
  [
    'a place in a table',
    html`<table><tbody>${PLACE}<tr><td>${CONTENT}</td></tr></tbody></table>`,
    [{ template: html`<tr><td>${CONTENT}</td></tr>`, values: [1] }, 2],
  ],
  ['a template', html`<p>a${PLACE}b</p>`, [bold('x')]],
  [
    'a template with several roots',
    html`<p>${PLACE}<br></p>`,
    [{ template: PAIR, values: [1, 2] }],
  ],
  ['a list', html`<p>a${PLACE}b</p>`, [[row(1), row(2)]]],
  ['a list as content', html`<p>${CONTENT}</p>`, [[row(1), row(2)]]],
  ['an empty list', html`<p>a${PLACE}b</p>`, [[]]],
  [
    'SVG',
    html`<svg${attribute('viewBox')}><g>${CONTENT}</g></svg>`,
    ['0 0 1 1', 'a'],
  ],
  ['a comment of the template', html`<p><!--a-->${PLACE}</p>`, [1]],
  ['a single text as the root', html`${PLACE}`, ['a']],
];
