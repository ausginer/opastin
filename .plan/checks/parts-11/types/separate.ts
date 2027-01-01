// RD-24's form with the types of parts-10: which mistakes does TypeScript miss? Nothing here is an error.
type AttributeHole<N extends string=string>={kind:'attribute';name:N}; type PropertyHole<T=unknown>={kind:'property';name:string;type?:T}; type ContentHole={kind:'content'}; type RefHole={kind:'ref'}; type ListHole={kind:'list'};
type Hole=AttributeHole|PropertyHole<any>|ContentHole|RefHole|ListHole;
type Text=string|number|boolean|null|undefined;
declare class AttributePart{write(v:Text):void} declare class PropertyPart<T>{write(v:T):void;readonly p:T} declare class ContentPart{write(v:Text|Content):void} declare class ListPart{write(v:readonly Content[]):void}
type Template<H extends readonly Hole[]=readonly Hole[]>=Readonly<{chunks:readonly string[];holes:H}>;
type Value<H>=H extends AttributeHole?Text:H extends PropertyHole<infer T>?T:H extends ContentHole?Text|Content:H extends ListHole?readonly Content[]:undefined;
type Part<H>=H extends AttributeHole?AttributePart:H extends PropertyHole<infer T>?PropertyPart<T>:H extends ContentHole?ContentPart:H extends ListHole?ListPart:Element;
type Values<H extends readonly Hole[]>={readonly [K in keyof H]:Value<H[K]>}; type Parts<H extends readonly Hole[]>={readonly [K in keyof H]:Part<H[K]>};
type Content=Readonly<{template:Template<any>;values:readonly unknown[];key?:unknown}>;
declare function html<const H extends readonly Hole[]>(s:TemplateStringsArray,...h:H):Template<H>;
declare function attribute<const N extends string>(n:N):AttributeHole<N>; declare function content():ContentHole; declare function property<T>(n:string):PropertyHole<T>;
declare function create<const H extends readonly Hole[]>(t:Template<H>,v:Values<NoInfer<H>>):{root:Element;parts:Parts<H>};

const ITEM = html`<li${attribute('class')}>${content()}</li>`;
const LIST = html`<ul>${list()}</ul>`;
declare function list(): ListHole;
// A row without its second value, and one whose value is a symbol.
create(LIST, [[{ template: ITEM, values: ['new'] }, { template: ITEM, values: ['new', Symbol()] }]]);
// The class and the text in the wrong order.
create(ITEM, ['Tea', 'new']);
export {};
