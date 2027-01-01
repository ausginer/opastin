// Shared by both forms: makes, hydrates and updates a group. `read(content, i)` is the only difference.
import { FreshNodes } from '../../../../packages/parts/src/fresh-nodes.ts';
import { toText } from '../../../../packages/parts/src/values.ts';
import { ContentPart as Base } from '../../parts-10/designs/g/content-part.ts';
import { ListPart as BaseList } from '../../parts-10/designs/g/list-part.ts';
export const core = (read: (content: any, index: number) => any) => {
  const isContent = (v: any) => typeof v === 'object' && v !== null;
  const group = (content: any, nodes: any, parts: any[]): any => ({ nodes, parts, content, update(next: any) { for (let i = 0; i < parts.length; i++) parts[i].write(read(next, i)); }, dispose() {} });
  const make = (content: any): any => { const nodes: any = new FreshNodes(content.template); return group(content, nodes, content.template.holes.map((_: any, i: number) => { const h = content.holes[i]; const p = new h.Part(h.kind === 'content' ? nodes.place() : nodes.element(), h); p.write(read(content, i)); return p; })); };
  class ContentPart { part: any; group: any; constructor(place: any, hole: any, value?: any, adopted?: any) { this.group = adopted; this.part = new Base(place, hole, adopted ? () => adopted : value, adopted); }
    write(v: any) { if (!isContent(v)) { this.group = null; this.part.write(v); } else if (this.group?.content.template === v.template) this.group.update(v); else this.part.write(() => (this.group = make(v))); } }
  class ListPart extends BaseList<any> { constructor(place: any, _hole: any, rows?: any, adopted?: any) { super(place, { key: (r: any) => r.key, row: make }, rows, adopted); } }
  return { make, group, isContent, ContentPart, ListPart, toText };
};
