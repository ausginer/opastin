import '../parts/use-alien.js';
import { setup } from './parts-sel.js';
import { bench } from './harness.js';
window.result = bench(setup);
