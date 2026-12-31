// Prototype compiler: a component .tsx -> one module with the server view as written and a client graph.
// Rules: a const in the view that reads a prop, a model field or another such const becomes computed;
// every JSX expression becomes a part; .map whose row has key becomes a keyed list;
// inside a row, 'key === source' becomes a selector.
import { createRequire } from 'node:module';
const require = createRequire('/workspaces/material-x/package.json');
const { transformSync } = require('oxc-transform');
const { parseSync } = require('oxc-parser');
const MagicString = require('magic-string').default ?? require('magic-string');

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const LIVE = new Set(['value', 'checked']);
const escText = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);
const escAttr = (s) => escText(s).replace(/"/g, '&quot;');
const unparen = (n) => (n.type === 'ParenthesizedExpression' ? unparen(n.expression) : n);

// JSX text: lines trimmed where they meet a line break, empty lines dropped, the rest joined by a space.
function jsxText(raw) {
  const lines = raw.split(/\r\n|\n|\r/);
  let out = '';
  lines.forEach((line, i) => {
    let l = line.replace(/\t/g, ' ');
    if (i) l = l.replace(/^ +/, '');
    if (i < lines.length - 1) l = l.replace(/ +$/, '');
    if (l) out += (out ? ' ' : '') + l;
  });
  return out;
}

// Names a pattern binds.
function bound(p, out = []) {
  if (!p) return out;
  if (p.type === 'Identifier') out.push(p.name);
  else if (p.type === 'ObjectPattern') for (const q of p.properties) bound(q.type === 'RestElement' ? q.argument : q.value, out);
  else if (p.type === 'ArrayPattern') for (const q of p.elements) bound(q, out);
  else if (p.type === 'AssignmentPattern') bound(p.left, out);
  else if (p.type === 'RestElement') bound(p.argument, out);
  return out;
}
const isFn = (n) => n.type === 'ArrowFunctionExpression' || n.type === 'FunctionExpression' || n.type === 'FunctionDeclaration';
// The names a nested function declares, so that its own c or code is not taken for an outer one.
function localsOf(fn) {
  const names = fn.params.flatMap((p) => bound(p));
  const scan = (n) => {
    if (!n || typeof n !== 'object') return;
    if (Array.isArray(n)) return n.forEach(scan);
    if (n.type && isFn(n)) return;
    if (n.type === 'VariableDeclarator') names.push(...bound(n.id));
    for (const k in n) if (typeof n[k] === 'object') scan(n[k]);
  };
  scan(fn.body);
  return names;
}

export function compile(src, filename, { base = '../' } = {}) {
  const code = transformSync(filename, src, { jsx: 'preserve' }).code.replace(/(from\s+["'][^"']+)\.ts(["'])/g, '$1.js$2');
  const { program, errors } = parseSync(filename.replace(/\.tsx$/, '.jsx'), code);
  if (errors.length) throw new Error(errors.map((e) => e.message).join('\n'));
  const text_ = (n) => code.slice(n.start, n.end);
  const fail = (msg, node) => { throw new Error(filename + ': ' + msg + (node ? ': ' + text_(node).slice(0, 80) : '')); };

  // An expression's source with each free name in map replaced; special(node) may replace a whole node.
  function rewrite(node, map, special) {
    const edits = [];
    const visit = (n, parent, key, shadow) => {
      if (!n || typeof n !== 'object') return;
      if (Array.isArray(n)) return n.forEach((c) => visit(c, parent, key, shadow));
      if (!n.type) return;
      const s = special?.(n);
      if (s != null) return void edits.push([n.start, n.end, s]);
      if (n.type === 'Identifier') {
        if (parent?.type === 'MemberExpression' && key === 'property' && !parent.computed) return;
        if (parent?.type === 'Property' && key === 'key' && !parent.computed) return;
        if (shadow.has(n.name) || !map.has(n.name)) return;
        return void edits.push([n.start, n.end, parent?.type === 'Property' && parent.shorthand ? n.name + ': ' + map.get(n.name) : map.get(n.name)]);
      }
      if (isFn(n)) return visit(n.body, n, 'body', new Set([...shadow, ...localsOf(n)]));
      if (n.type === 'JSXElement' || n.type === 'JSXFragment') fail('JSX inside an expression is not supported yet', n);
      for (const k in n) if (k !== 'start' && k !== 'end' && typeof n[k] === 'object') visit(n[k], n, k, shadow);
    };
    visit(node, null, null, new Set());
    let out = text_(node);
    for (const [a, b, t] of edits.sort((x, y) => y[0] - x[0])) out = out.slice(0, a - node.start) + t + out.slice(b - node.start);
    return out;
  }
  const HIT = '@@read@@';
  const reads = (node, names) => rewrite(node, new Map([...names].map((n) => [n, HIT]))).includes(HIT);

  // A .map((param) => <row key=...>) call.
  function asList(e) {
    e = unparen(e);
    if (e.type !== 'CallExpression' || e.callee.type !== 'MemberExpression' || e.callee.property.name !== 'map') return null;
    const fn = e.arguments[0];
    if (!fn || fn.type !== 'ArrowFunctionExpression' || fn.params.length !== 1) return null;
    const body = unparen(fn.body);
    return body.type === 'JSXElement' ? { source: e.callee.object, param: fn.params[0], row: body } : null;
  }

  // A condition whose results are elements: cond && <a/>, cond ? <a/> : <b/>, nested.
  // null, undefined and false are nothing; anything else is not a block.
  const NOTHING = (n) => (n.type === 'Literal' && (n.value === null || n.value === false)) || (n.type === 'Identifier' && n.name === 'undefined');
  function asBlock(e) {
    const leaves = [];
    const ok = (n) => {
      n = unparen(n);
      if (n.type === 'JSXElement') return leaves.push(n), true;
      if (NOTHING(n)) return true;
      if (n.type === 'ConditionalExpression') return ok(n.consequent) && ok(n.alternate);
      if (n.type === 'LogicalExpression' && n.operator === '&&') return ok(n.right);
      return false;
    };
    const x = unparen(e);
    return (x.type === 'ConditionalExpression' || x.type === 'LogicalExpression') && ok(x) && leaves.length ? { expr: x, leaves } : null;
  }
  // The block's structure as code. Server and client both use it, so 'a && <b/>' with a = 0 shows nothing on both.
  function branchCode(n, test, leaf, none, leaves) {
    n = unparen(n);
    const next = (x) => branchCode(x, test, leaf, none, leaves);
    if (n.type === 'JSXElement') return leaf(leaves.indexOf(n));
    if (n.type === 'ConditionalExpression') return '(' + test(n.test) + ' ? ' + next(n.consequent) + ' : ' + next(n.alternate) + ')';
    if (n.type === 'LogicalExpression') return '(' + test(n.left) + ' ? ' + next(n.right) + ' : ' + none + ')';
    return none;
  }
  const out = new MagicString(code);
  const components = new Set();
  for (const s of program.body) {
    if (s.type !== 'ImportDeclaration' || !s.source.value.endsWith('.tsx')) continue;
    const [sp, ...rest] = s.specifiers;
    if (rest.length || sp?.type !== 'ImportSpecifier' || sp.imported.name !== sp.local.name) fail('a component is imported by its name alone', s);
    components.add(sp.local.name);
    out.overwrite(s.start, s.end, 'import * as ' + sp.local.name + ' from ' + JSON.stringify(s.source.value.replace(/\.tsx$/, '.js')) + ';');
  }
  const isComponent = (el) => {
    const n = el.openingElement.name;
    if (n.type !== 'JSXIdentifier' || !/^[A-Z]/.test(n.name)) return false;
    if (!components.has(n.name)) fail('a component is imported from its .tsx module', el);
    return true;
  };
  // A component's attributes: props, and key and ref, which belong to the parent.
  function componentOf(el) {
    const c = { name: el.openingElement.name.name, props: [], key: null, ref: null };
    const kids = kidsOf(el.children);
    if (kids.length) c.props.push(['children', { fragment: template(kids, true) }]);
    for (const a of el.openingElement.attributes) {
      if (a.type !== 'JSXAttribute') fail('spread attributes are not supported', a);
      const n = a.name.name, v = a.value;
      if (n === 'key') c.key = v.expression;
      else if (n === 'ref') { if (v.expression.type !== 'MemberExpression' || v.expression.object.name !== refsName) fail('ref takes refs.<name>', a); c.ref = v.expression.property.name; }
      else if (v?.type === 'JSXExpressionContainer' && unparen(v.expression).type === 'JSXElement') c.props.push([n, { fragment: template([unparen(v.expression)], true) }]);
      else c.props.push([n, v == null ? { literal: 'true' } : v.type === 'Literal' ? { literal: JSON.stringify(v.value) } : v.expression]);
    }
    return c;
  }
  const view = program.body.find((s) => s.type === 'ExportNamedDeclaration' && s.declaration?.type === 'FunctionDeclaration' && /^[A-Z]/.test(s.declaration.id.name))?.declaration;
  if (!view) fail('no view: an exported function named like the component');
  const [propsP, modelP, refsP] = view.params, refsName = refsP?.name;
  const stmts = view.body.body, ret = stmts.at(-1);
  if (ret?.type !== 'ReturnStatement') fail('the view ends with return <jsx>', view);

  // ---- templates: static HTML chunks and holes, as the runtime takes them ----
  // A fragment template has several roots: the children a parent passes to a component.
  const templates = [];
  const kidsOf = (children) => children.filter((c) => (c.type === 'JSXText' ? jsxText(c.value) : c.type !== 'JSXExpressionContainer' || c.expression.type !== 'JSXEmptyExpression'));
  function template(input, frag = false) {
    const t = { id: 'T' + templates.length, chunks: [''], holes: [], items: [], key: null, frag };
    templates.push(t);
    const emit = (s) => { t.chunks[t.chunks.length - 1] += s; };
    const hole = (h, item) => { t.holes.push(h); t.items.push(item); t.chunks.push(''); };
    const children = (kids) => {
      for (const c of kids) {
        if (c.type === 'JSXText') emit(escText(jsxText(c.value)));
        else if (c.type === 'JSXElement' && isComponent(c)) hole('[CHILD]', { kind: 'component', c: componentOf(c) });
        else if (c.type === 'JSXElement') element(c, false);
        else if (c.type === 'JSXExpressionContainer') {
          const l = asList(c.expression), block = !l && asBlock(c.expression);
          if (block) hole('[CHILD]', { kind: 'when', ...block, branches: block.leaves.map((el) => (isComponent(el) ? { c: componentOf(el) } : { t: template(el) })) });
          else hole('[CHILD]', !l ? { kind: 'child', expr: c.expression } : isComponent(l.row) ? { kind: 'list', ...l, c: componentOf(l.row) } : { kind: 'list', ...l, t: template(l.row) });
        } else fail('unsupported child', c);
      }
    };
    const element = (el, root) => {
      const tag = el.openingElement.name.name;
      emit('<' + tag);
      for (const a of el.openingElement.attributes) {
        if (a.type !== 'JSXAttribute') fail('spread attributes are not supported', a);
        const n = a.name.type === 'JSXNamespacedName' ? a.name.namespace.name + ':' + a.name.name.name : a.name.name, v = a.value;
        if (n === 'key') { if (!root) fail('key belongs on the row element', a); t.key = v.expression; continue; }
        if (v == null) { emit(' ' + n); continue; }
        if (v.type === 'Literal') { emit(' ' + n + '="' + escAttr(String(v.value)) + '"'); continue; }
        const e = v.expression;
        if (n === 'ref') {
          if (e.type !== 'MemberExpression' || e.object.name !== refsName) fail('ref takes refs.<name>', a);
          hole('[REF, ' + JSON.stringify(e.property.name) + ']', { kind: 'ref', name: e.property.name });
        } else if (LIVE.has(n)) hole('[PROP, ' + JSON.stringify(n) + ', true]', { kind: 'prop', name: n, expr: e });
        else hole('[ATTR, ' + JSON.stringify(n) + ']', { kind: 'attr', name: n, expr: e });
      }
      emit('>');
      if (VOID.has(tag)) return;
      const kids = kidsOf(el.children);
      // An expression alone in an element: the element holds it, with no markers. It may be text or children.
      if (kids.length === 1 && kids[0].type === 'JSXExpressionContainer' && !asList(kids[0].expression) && !asBlock(kids[0].expression)) hole('[TEXT]', { kind: 'text', expr: kids[0].expression });
      else children(kids);
      emit('</' + tag + '>');
    };
    if (frag) children(input); else element(input, true);
    return t;
  }
  const rootEl = unparen(ret.argument);
  if (rootEl.type !== 'JSXElement' || isComponent(rootEl)) fail('the view returns one element', ret);
  const main = template(rootEl);

  // ---- server: the view as written, its JSX replaced by h() ----
  const serverProps = (c) => '{ ' + c.props.map(([n, e]) => JSON.stringify(n) + ': ' + (e.fragment ? serverH(e.fragment) : e.literal ?? text_(e))).join(', ') + ' }';
  const serverC = (c) => 'hc(' + c.name + ', ' + serverProps(c) + (c.key ? ', ' + text_(c.key) : '') + ')';
  const serverValue = (it) => (it.kind === 'when' ? branchCode(it.expr, text_, (i) => (it.branches[i].c ? serverC(it.branches[i].c) : serverH(it.branches[i].t)), 'null', it.leaves) : it.kind === 'list' ? text_(it.source) + '.map((' + text_(it.param) + ') => ' + (it.c ? serverC(it.c) : serverH(it.t)) + ')' : it.kind === 'component' ? serverC(it.c) : text_(it.expr));
  const serverH = (t) => 'h(' + t.id + ', [' + t.items.filter((i) => i.kind !== 'ref').map(serverValue).join(', ') + ']' + (t.key ? ', ' + text_(t.key) : '') + ')';
  out.overwrite(ret.argument.start, ret.argument.end, serverH(main));

  // ---- client: consts that read signals -> computed, holes -> parts ----
  const signals = new Set([...bound(propsP), ...bound(modelP)]);
  const outerMap = () => new Map([...signals].map((n) => [n, n + '.value']));
  const lines = [];
  for (const s of stmts.slice(0, -1)) {
    if (s.type !== 'VariableDeclaration' || s.kind !== 'const') fail('only const declarations before return', s);
    for (const d of s.declarations) {
      if (d.id.type !== 'Identifier') fail('destructuring a derived value is not supported yet', d);
      if (reads(d.init, signals)) { lines.push('const ' + d.id.name + ' = computed(() => ' + rewrite(d.init, outerMap()) + ');'); signals.add(d.id.name); }
      else lines.push('const ' + text_(d) + ';');
    }
  }
  const map = outerMap();
  let lists = 0, selectors = 0, comps = 0, blocks = 0;
  // A component's props: one source per prop, read by its computed signals.
  let frags = 0;
  // A fragment prop: the parent binds its holes to the parent's own signals; the component only places it.
  // Its refs belong to the parent and arrive once the component has placed it.
  const clientProps = (c, map, special, pre, refs) => '{ ' + c.props.map(([n, e]) => {
    if (!e.fragment) return JSON.stringify(n) + ': () => ' + (e.literal ?? rewrite(e, map, special));
    const d = frags++, f = 'fragment' + d, fr = 'fragmentRefs' + d, r = 'f' + d, b = bind(e.fragment, r, map, special);
    pre.push('const ' + fr + ' = {};', 'const ' + f + ' = fragment(' + e.fragment.id + ', (' + r + ') => {', ...b.body.map((l) => '  ' + l),
      ...(b.refs.length ? ['  Object.assign(' + fr + ', { ' + b.refs.map(([n, x]) => (n === '...' ? '...' + x : n + ': ' + x)).join(', ') + ' });'] : []), '});');
    if (b.refs.length) refs.push(['...', fr]);
    return JSON.stringify(n) + ': () => ' + f;
  }).join(', ') + ' }';
  function bind(t, nodes, map, special) {
    const body = [], refs = [];
    t.items.forEach((it, i) => {
      const at = nodes + '[' + i + ']';
      if (it.kind === 'ref') return void refs.push([it.name, at]);
      if (it.kind === 'component') {
        const v = 'c' + comps++;
        const pre = [], props = clientProps(it.c, map, special, pre, refs);
        body.push(...pre, 'const ' + v + ' = component(' + at + ', ' + it.c.name + ', ' + props + ', use);');
        if (it.c.ref) refs.push([it.c.ref, v + '.root']);
        return;
      }
      if (it.kind === 'when') {
        // One branch at a time; a branch is made when its condition starts to hold, and disposed when it stops.
        const d = blocks++, W = 'when' + d;
        const fns = it.branches.map((b, i) => {
          const r = 'b' + d + '_' + i, root = 'broot' + d + '_' + i;
          if (b.c) {
            const pre = [], fr = [], props = clientProps(b.c, map, special, pre, fr);
            if (fr.length) fail('refs inside the children of a component in a condition are not supported yet', it.expr);
            return { lines: [...pre, 'const ' + r + ' = instance(' + b.c.name + ', ' + props + ', node, use);'], root: r + '.root', refs: b.c.ref ? [[b.c.ref, r + '.root']] : [] };
          }
          const x = bind(b.t, r, map, special);
          if (x.refs.some(([n]) => n === '...')) fail('refs inside the children of a component in a condition are not supported yet', it.expr);
          return { lines: ['const [' + root + ', ' + r + '] = instantiate(' + b.t.id + ', node);', ...x.body], root, refs: x.refs };
        });
        body.push('const ' + W + ' = when(' + at + ', () => ' + branchCode(it.expr, (n) => rewrite(n, map, special), String, '-1', it.leaves) + ', [');
        for (const f of fns) body.push('  (node) => {', ...f.lines.map((l) => '    ' + l), '    return { root: ' + f.root + f.refs.map(([n, e]) => ', ' + n + ': ' + e).join('') + ' };', '  },');
        body.push(']);');
        // A ref inside a branch is null while the branch is not shown; a ref to rows is an empty Map then.
        const seen = new Set();
        for (const f of fns) for (const [n, e] of f.refs) if (!seen.has(n)) { seen.add(n); refs.push([n, 'branchRef(' + W + ', ' + JSON.stringify(n) + (e.startsWith('rowRefs(') ? ', true' : '') + ')']); }
        return;
      }
      if (it.kind !== 'list') {
        // A hole that reads no signal, as the key's field in a row, is written once, without an effect.
        const e = rewrite(it.expr, map, special), live = special?.(it.expr) != null || [...map].some(([k, v]) => v.endsWith('.value') && reads(it.expr, new Set([k])));
        return void body.push(it.kind + '(' + at + ', ' + (it.kind === 'attr' || it.kind === 'prop' ? JSON.stringify(it.name) + ', ' : '') + (live ? '() => ' : '') + e + (it.kind === 'prop' ? ', true' : '') + ');');
      }
      const rowKey = it.c ? it.c.key : it.t.key;
      if (!rowKey) fail('a row needs key', it.row);
      const d = lists++, L = 'list' + d, item = 'item' + d, r = 'r' + d, root = 'root' + d, keyText = text_(rowKey);
      // Inside the row, its parameters read the row's item signal. A destructured field gets a computed of
      // its own, so a new item reruns only what reads a field that changed; the key's field never changes.
      const rowMap = new Map(map), fields = [];
      if (it.param.type === 'Identifier') rowMap.set(it.param.name, item + '.value');
      else if (it.param.type === 'ObjectPattern') for (const p of it.param.properties) {
        if (p.type !== 'Property' || p.value.type !== 'Identifier') fail('row parameter', p);
        const local = p.value.name, v = local + '$' + d;
        if (local === keyText) { fields.push('const ' + v + ' = ' + item + '.value.' + p.key.name + ';'); rowMap.set(local, v); }
        else { fields.push('const ' + v + ' = computed(() => ' + item + '.value.' + p.key.name + ');'); rowMap.set(local, v + '.value'); }
      } else fail('row parameter', it.param);
      // key === an outer source: one selector outside the row, so a change reruns two rows, not all.
      const rowNames = new Set(bound(it.param)), hoisted = [];
      const selector = (n) => {
        if (n.type !== 'BinaryExpression' || n.operator !== '===') return null;
        const [k, other] = text_(n.left) === keyText ? [n.left, n.right] : text_(n.right) === keyText ? [n.right, n.left] : [];
        if (!k || reads(other, rowNames) || !reads(other, signals)) return null;
        const s = 'isSelected' + selectors++;
        hoisted.push('const ' + s + ' = selector(() => ' + rewrite(other, map) + ');');
        return s + '(' + rewrite(k, rowMap) + ')';
      };
      const row = it.c
        ? (() => { const pre = [], fr = [], props = clientProps(it.c, rowMap, selector, pre, fr); if (fr.length) fail('refs inside the children of a row component are not supported yet', it.row); return { lines: [...pre, 'const ' + r + ' = instance(' + it.c.name + ', ' + props + ', node, use);'], root: r + '.root', refs: it.c.ref ? [[it.c.ref, r + '.root']] : [] }; })()
        : (() => { const b = bind(it.t, r, rowMap, selector); return { lines: ['const [' + root + ', ' + r + '] = instantiate(' + it.t.id + ', node);', ...b.body], root, refs: b.refs }; })();
      body.push(...hoisted,
        'const ' + L + ' = list(' + at + ', () => ' + rewrite(it.source, map) + ', (' + text_(it.param) + ') => ' + keyText + ', (' + item + ', node) => {',
        ...[...fields, ...row.lines].map((l) => '  ' + l),
        '  return { root: ' + row.root + row.refs.map(([n, e]) => ', ' + n + ': ' + e).join('') + ' };',
        '});');
      for (const [n] of row.refs) refs.push([n, 'rowRefs(' + L + ', ' + JSON.stringify(n) + ')']);
    });
    return { body, refs };
  }
  const top = bind(main, 'n', map, null);
  const client = ['', '', '// Client: the same view as a graph.',
    'export function client(' + [propsP, modelP].map((p) => (p ? text_(p) : '_')).join(', ') + ', node, use) {',
    ...lines.map((l) => '  ' + l),
    '  const [root, n] = instantiate(' + main.id + ', node);',
    ...top.body.map((l) => '  ' + l),
    '  return { root, refs: { ' + top.refs.map(([n, e]) => (n === '...' ? '...' + e : n + ': ' + e)).join(', ') + ' } };',
    '}', '', 'export const meta = { view: ' + view.id.name + ' };'].join('\n');
  out.appendRight(view.end, client);

  const head = ["import { template, h, hc, ATTR, PROP, TEXT, CHILD, REF } from '" + base + "rt.js';",
    "import { computed, instantiate, child, prop, attr, text, list, rowRefs, selector, component, instance, fragment, when, branchRef } from '" + base + "parts/reactive.js';",
    ...templates.map((t) => 'const ' + t.id + ' = template(' + JSON.stringify(t.chunks) + ', [' + t.holes.join(', ') + ']' + (t.frag ? ', true' : '') + ');')].join('\n');
  const lastImport = program.body.filter((s) => s.type === 'ImportDeclaration').at(-1);
  if (lastImport) out.appendRight(lastImport.end, '\n' + head + '\n'); else out.prepend(head + '\n\n');
  return '// Compiled from ' + filename + ' by compiler/compile.mjs\n' + out.toString();
}

if (process.argv[2]) {
  const { readFileSync, writeFileSync } = await import('node:fs');
  const [input, output, base] = process.argv.slice(2);
  writeFileSync(output, compile(readFileSync(input, 'utf8'), input.split('/').at(-1), { base }));
}
