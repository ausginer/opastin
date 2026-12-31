import { setup } from './solid-signal.jsx';
import { bench } from './harness.js';
window.result = bench(setup);
