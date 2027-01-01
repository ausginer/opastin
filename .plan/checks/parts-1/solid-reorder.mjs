// Does the prototype's keyed reordering, Solid's `reconcileArrays`, move a row whose
// order doesn't change? Run it from the repository's root:
//   node .plan/checks/parts-1/solid-reorder.mjs
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';

const source = execFileSync(
  'git',
  ['show', 'c355c9501e7c2c74a50858cd1760c9223d98864c:prototype/holes/rt.js'],
  { encoding: 'utf8' },
);
const start = source.indexOf('function reconcile(');
const reconcile = source.slice(start, source.indexOf('\n}\n', start) + 2);
const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage();
const result = await page.evaluate(`(() => {
  ${reconcile}
  return [[[1, 2, 3], [4, 2, 5]], [[1, 2, 3, 4, 5], [6, 2, 7, 4, 8]], [[1, 2, 3], [1, 4, 2, 3]]].map(([before, after]) => {
    const list = document.createElement('ul');
    document.body.append(list);
    const rows = new Map([...before, ...after].map((key) => {
      const row = document.createElement('li');
      row.innerHTML = '<input>';
      return [key, row];
    }));
    list.append(...before.map((key) => rows.get(key)));
    const kept = before.filter((key) => after.includes(key));
    rows.get(2).firstChild.focus();
    const observer = new MutationObserver(() => {});
    observer.observe(list, { childList: true });
    reconcile(list, before.map((key) => rows.get(key)), after.map((key) => rows.get(key)));
    const moved = new Set(observer.takeRecords().flatMap(({ addedNodes, removedNodes }) => [...addedNodes, ...removedNodes]));
    return { before, after, movedThoughTheOrderIsTheSame: kept.filter((key) => moved.has(rows.get(key))), row2KeepsTheFocus: document.activeElement === rows.get(2).firstChild };
  });
})()`);

for (const line of result) {
  console.log(JSON.stringify(line));
}

await browser.close();
