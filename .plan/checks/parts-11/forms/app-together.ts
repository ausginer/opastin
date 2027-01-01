import { k, read, html, keyed, attribute, field, content, list } from './together.ts';
const row = (i: any) => keyed(i.id, html`<tr${attribute('class', i.cls)}><td>${content(i.label)}</td><td><input${field(i.val)}></td></tr>`);
export const root = (m: any) => html`<table><caption>${content(m.title)}</caption><tbody>${list(m.rows.map(row))}</tbody></table>`;
export { k, read };
