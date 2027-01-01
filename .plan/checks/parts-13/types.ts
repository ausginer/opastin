// What TypeScript reports. Copied beside packages/parts/tests/types/templates.ts, and read
// with `tsrs -p tsconfig.json --noEmit`. The result is in types.txt.
import { attribute, content, create, element, html, hydrate, keyed, list, property, setup, type Part } from '../../src/index.ts';
const a = (x: string) => html`<i${attribute('title', x)}>${content(x)}</i>`;
const b = (x: string) => html`<b${attribute('class', x)}>${content(x)}</b>`;
create(a('1')).write(b('2')); // 1: another literal of the same kinds
class ForInput implements Part<string> { readonly #e: HTMLInputElement; constructor(target: HTMLInputElement) { this.#e = target; } write(v: string): void { this.#e.value = v; } }
property('value', 'a', { attribute: 'value', editable: true }, ForInput); // 2: a class for one kind of element
class Num implements Part<number> { readonly #e: Element; constructor(target: Element) { this.#e = target; } write(v: number): void { this.#e.id = String(v); } }
property('value', 3, { attribute: 'value', editable: true }, Num); // 3
property('value', 3, { attribute: 'value', editable: true }); // 4: a number for an editable value
content(); // 5
html`<i${'text'}></i>`; // 6: a value without a hole
html`<i>${[a('1')]}</i>`; // 7
hydrate(document, a('1')); // 8
create(html`<i${element()}${property('valeu', 1)}></i>`).parts[1].write('x'); // 9: other type
list([keyed(1, setup(a('1'), ({ parts: [, , third] }) => { third; }))]); // 10
