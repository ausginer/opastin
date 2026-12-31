import '../parts/use-preact.js';
import { setup } from './compiled.js';
import { bench } from './harness.js';
window.result = bench(setup);
