export function bench(setup) {
  const host = document.getElementById('main'), b = setup(host), flush = b.flush ?? (() => {});
  const settle = () => { flush(); return document.body.offsetHeight; };
  const time = (f) => { const t0 = performance.now(); f(); settle(); return performance.now() - t0; };
  // [name, samples, untimed setup, timed operation, repetitions inside one sample]
  const cases = [
    ['create 1k', 10, () => b.clear(), () => b.run(1000), 1],
    ['replace 1k', 10, () => b.run(1000), () => b.run(1000), 1],
    ['update every 10th', 10, () => b.run(1000), () => b.update(), 5],
    ['select row', 10, () => b.run(1000), (k) => b.select(b.idAt(k * 7)), 10],
    ['swap rows', 10, () => b.run(1000), () => b.swap(), 10],
    ['remove row', 10, () => b.run(1000), (k) => b.remove(b.idAt(4 + k)), 10],
    ['create 10k', 5, () => b.clear(), () => b.run(10000), 1],
    ['append 1k', 10, () => b.run(1000), () => b.add(1000), 1],
    ['clear 1k', 10, () => b.run(1000), () => b.clear(), 1],
  ];
  const out = {};
  for (const [name, n, prep, op, k] of cases) {
    const samples = [];
    for (let s = 0; s < n + 3; s++) {
      prep(); settle();
      let t = 0;
      for (let j = 0; j < k; j++) t += time(() => op(j));
      if (s >= 3) samples.push(t / k);
    }
    samples.sort((x, y) => x - y);
    out[name] = samples[samples.length >> 1];
  }
  // The same operations must leave the same table.
  b.run(1000); settle(); b.select(b.idAt(3)); settle(); b.swap(); settle(); b.remove(b.idAt(0)); settle(); b.update(); settle();
  const rows = [...host.querySelectorAll('tr')];
  out.check = rows.length + '|' + rows.slice(0, 12).map((r) => r.className + ':' + r.textContent).join('|') + '|' + rows[997]?.textContent;
  out.isolated = globalThis.crossOriginIsolated;
  return out;
}
