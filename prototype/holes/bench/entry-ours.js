import { setup } from './ours.js';
import { bench } from './harness.js';
window.result = bench(setup);
