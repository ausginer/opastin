import { ServerNodes } from '../../../../packages/parts/src/server-nodes.ts';
import { ServerCursor } from '../../../../packages/parts/src/server-cursor.ts';
import { compareAttribute } from '../../../../packages/parts/src/mismatch.ts';
export const hydrator = (read: any, k: any) => {
  const attach = (content: any, c: any): any => { const nodes: any = new ServerNodes(content.template, c);
    const parts = content.holes.map((h: any, i: number) => { const v = read(content, i);
      if (h.kind === 'content') { const t = nodes.place(); if (h.list) { const rows = v.map((r: any) => c.group((s: any) => attach(r, s))); if (!rows.length) t.adopt(c.empty()); return new h.Part(t, h, v, rows); }
        if (k.isContent(v)) { const g = c.group((s: any) => attach(v, s)); t.adopt(g.nodes); return new h.Part(t, h, v, g); } const x = k.toText(v); t.adopt(x ? c.text(x) : c.empty()); return new h.Part(t, h, v); }
      const t = nodes.element(); if (h.kind === 'attribute') compareAttribute(t, h.name, v); return new h.Part(t, h, v); });
    nodes.end(); return k.group(content, nodes, parts); };
  return (host: any, content: any) => { const c = new ServerCursor(host); const g = attach(content, c); c.finish(); return g; };
};
