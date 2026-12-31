import '../parts/use-preact.js';
import { setup } from './compiled.js';
const b = setup(document.getElementById('main'));
b.run(1000);
window.go = (n) => { const t0 = performance.now(); for (let i = 0; i < n; i++) { b.update(); document.body.offsetHeight; } return (performance.now() - t0) / n; };
window.ready = true;
