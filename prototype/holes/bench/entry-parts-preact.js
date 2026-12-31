import '../parts/use-preact.js';
import { setup } from './parts.js';
import { bench } from './harness.js';
window.result = bench(setup);
