
import { createRequire } from 'node:module';
const require = createRequire('/workspaces/material-x/package.json');
const { transformSync } = require('oxc-transform');
const { parseSync } = require('oxc-parser');
import { readFileSync } from 'node:fs';
const src = readFileSync(process.argv[2], 'utf8');
const t = transformSync('x.tsx', src, { jsx: 'preserve', typescript: { onlyRemoveTypeImports: false } });
console.log(t.errors.length, t.code.slice(0, 1800));
const p = parseSync('x.jsx', t.code);
console.log(p.errors.length, Object.keys(p), p.program.body.map(s => s.type + ':' + s.start));
