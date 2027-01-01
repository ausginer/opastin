// Does TypeScript infer the parts and the values from the literal? tsrs -p .plan/checks/parts-10/types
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
const ITEM=html`<li${attribute('class')}>${content()} <input${property<string>('value')}></li>`;
const {parts:[state,name,field]}=create(ITEM,['new','Tea','x']);
state.write(false); name.write(3); field.write('y');
// @ts-expect-error a property takes its own type
field.write(3);
// @ts-expect-error one value is missing
create(ITEM,['new','Tea']);
// @ts-expect-error the types of the values are in another order
create(ITEM,['new','Tea',5]);
// @ts-expect-error there are three parts
const {parts:[,,,fourth]}=create(ITEM,['new','Tea','x']);
export {};
