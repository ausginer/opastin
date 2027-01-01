// Is an element around a component's view neutral? node wrapper.mjs, with playwright where Node finds it.
import { chromium, firefox, webkit } from 'playwright';

const html = (wrap) => {
  const around = (content) => (wrap ? `<div style="display: contents">${content}</div>` : content);
  return `<!doctype html>
<x-item>${around('<b slot="headline">headline</b><i slot="support">support</i>')}</x-item>
<table><tbody>${around('<tr><td>row</td></tr><tr><td>its details</td></tr>')}</tbody></table>
<select>${around('<option>one</option><option>two</option>')}</select>
<dl>${around('<dt>term</dt><dd>meaning</dd>')}</dl>
<script>
  customElements.define('x-item', class extends HTMLElement {
    constructor() { super().attachShadow({ mode: 'open' }).innerHTML = '<slot name="headline"></slot><slot name="support"></slot><slot></slot>'; }
  });
</script>`;
};
for (const [name, engine] of Object.entries({ chromium, firefox, webkit })) {
  const browser = await engine.launch();
  const tab = await browser.newPage();
  for (const wrap of [false, true]) {
    await tab.setContent(html(wrap));
    const result = await tab.evaluate(() => ({
      slots: [...document.querySelector('x-item').shadowRoot.querySelectorAll('slot')].map((slot) => slot.assignedElements().map((element) => element.localName).join()),
      rowsInTheBody: document.querySelectorAll('tbody > tr').length,
      wrapperLeftTheTable: document.querySelector('table').previousElementSibling?.localName === 'div',
      options: document.querySelector('select').options.length,
      terms: document.querySelectorAll('dl > dt').length,
    }));
    console.log(name, wrap ? 'with an element around  ' : 'without', JSON.stringify(result));
  }
  await browser.close();
}
