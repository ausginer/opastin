import { k, read, html, fill, attribute, property, content, list } from './separate.ts';
const ROW = html`<tr${attribute('class')}><td>${content()}</td><td><input${property({ name: 'value', server: { attribute: 'value' }, editable: true })}></td></tr>`;
const ROOT = html`<table><caption>${content()}</caption><tbody>${list()}</tbody></table>`;
const row = (i: any) => fill(ROW, [i.cls, i.label, i.val], i.id);
export const root = (m: any) => fill(ROOT, [m.title, m.rows.map(row)]);
export { k, read };
