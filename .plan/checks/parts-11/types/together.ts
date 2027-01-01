// A literal whose holes have their values: does TypeScript infer the parts, and find the mistakes of separate.ts?
type Text = string | number | boolean | null | undefined;
interface Part<V> { write(value: V): void }
type Hole<P = unknown> = { readonly part?: P };
declare class Content<H extends readonly Hole[] = readonly Hole[]> { #mark: H; readonly holes: H }
type Row = { readonly key: unknown; readonly content: Content<any> };
type Parts<H> = { readonly [K in keyof H]: H[K] extends Hole<infer P> ? P : never };
declare function html<const H extends readonly Hole[]>(chunks: TemplateStringsArray, ...holes: H): Content<H>;
// A class of the user's own says how its value is written, when an attribute can't take the value itself.
type AttributeClass<V> = (new (element: Element, hole: Hole, value?: V) => Part<V>) & (V extends Text ? {} : { toAttribute(value: V): Text });
declare function attribute(name: string, value: Text): Hole<Part<Text>>;
declare function attribute<V>(name: string, value: V, type: AttributeClass<V>): Hole<Part<V>>;
declare function content(value: Text | Content<any>): Hole<Part<Text | Content<any>>>;
declare function list(rows: readonly Row[]): Hole<Part<readonly Row[]>>;
declare function keyed(key: unknown, content: Content<any>): Row;
declare function element(): Hole<Element>;
declare function create<H extends readonly Hole[]>(content: Content<H>): { root: Element | DocumentFragment; parts: Parts<H>; write(content: Content<H>): void };

type Item = { id: number; state: string; name: string };
const item = ({ state, name }: Item) => html`<li${attribute('class', state)}>${content(name)}<button${element()}></button></li>`;
const items = (rows: readonly Item[]) => html`<ul>${list(rows.map((row) => keyed(row.id, item(row))))}</ul>`;
const { parts: [state, name, button], write } = create(item({ id: 1, state: 'new', name: 'Tea' }));
state.write(false); name.write(3); button.addEventListener('click', () => {});
write(item({ id: 1, state: 'old', name: 'Tea' }));
create(items([])).parts[0].write([keyed(1, item({ id: 1, state: 'new', name: 'Tea' }))]);

class Tokens implements Part<readonly string[]> { constructor(_element: Element, _hole: Hole, _value?: readonly string[]) {} static toAttribute(value: readonly string[]) { return value.join(' '); } write(_value: readonly string[]) {} }
class Untold implements Part<readonly string[]> { constructor(_element: Element, _hole: Hole, _value?: readonly string[]) {} write(_value: readonly string[]) {} }
create(html`<i${attribute('class', ['a', 'b'], Tokens)}></i>`).parts[0].write(['c']);
// @ts-expect-error the class doesn't say what the attribute gets
attribute('class', ['a', 'b'], Untold);
// @ts-expect-error a row without one of its values
items([{ id: 1, state: 'new' }]);
// @ts-expect-error a value that isn't text
content(Symbol());
// @ts-expect-error an object from elsewhere isn't a template
content({ template: { chunks: ['<b>'], holes: [] }, values: [] });
// @ts-expect-error a hole without its value
attribute('class');
// @ts-expect-error there are three parts
create(item({ id: 1, state: 'new', name: 'Tea' })).parts[3];
export {};
