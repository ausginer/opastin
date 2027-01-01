// The alternative: a literal in a function, and each hole has its value.
import { core } from './core.ts';
import { AttributePart } from '../../parts-10/designs/g/attribute-part.ts';
import { PropertyPart } from '../../parts-10/designs/g/property-part.ts';
export const read = (c: any, i: number) => c.holes[i].value;
export const k = core(read);
const templates = new WeakMap<any, any>();
export const html = (chunks: any, ...holes: any[]) => { let template = templates.get(chunks); if (!template) templates.set(chunks, (template = { chunks, holes })); return { template, holes, key: undefined as any }; };
export const keyed = (key: any, c: any) => { c.key = key; return c; };
export const attribute = (name: string, value: any) => ({ kind: 'attribute', name, value, Part: AttributePart });
const VALUE = { name: 'value', server: { attribute: 'value' }, editable: true };
export const field = (value: any) => ({ kind: 'property', name: VALUE.name, server: VALUE.server, editable: true, value, Part: PropertyPart });
export const content = (value: any) => ({ kind: 'content', value, Part: k.ContentPart });
export const list = (value: any) => ({ kind: 'content', list: true, value, Part: k.ListPart });
