// RD-24: a constant template, and its values in an array.
import { core } from './core.ts';
import { AttributePart } from '../../parts-10/designs/g/attribute-part.ts';
import { PropertyPart } from '../../parts-10/designs/g/property-part.ts';
export const read = (c: any, i: number) => c.values[i];
export const k = core(read);
export const html = (chunks: any, ...holes: any[]) => ({ chunks, holes });
export const fill = (template: any, values: any[], key?: any) => ({ template, holes: template.holes, values, key });
export const attribute = (name: string) => ({ kind: 'attribute', name, Part: AttributePart });
export const property = (o: any) => ({ ...o, kind: 'property', Part: PropertyPart });
export const content = () => ({ kind: 'content', Part: k.ContentPart });
export const list = () => ({ kind: 'content', list: true, Part: k.ListPart });
