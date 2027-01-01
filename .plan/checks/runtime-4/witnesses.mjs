// Applies one change to the source at a time, runs the package's tests, and prints
// the rows that fail. It restores each file. Run it from the repository's root, after
// a build of `parts`:
//   node .plan/checks/runtime-4/witnesses.mjs [chromium|firefox|webkit] [name] [test file]
import { spawnSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const [engine = 'chromium', only, ...files] = process.argv.slice(2);
const root = new URL('../../../packages/runtime/', import.meta.url);
const run = (command, ...args) =>
  spawnSync('aube', ['exec', command, ...args], {
    cwd: root,
    encoding: 'utf8',
    env: { ...process.env, OP_TEST_ENGINES: engine, NO_COLOR: '1' },
    timeout: 180_000,
  });
const BACKSLASH = String.fromCodePoint(92);
const CALL = '((go: () => void) => {\n    go();\n  })(() => {';

// property, name, file, [from, to] ..., and { file, from, to } for a change of another file
const WITNESSES = [
  ['RD-14 1', 'a removed row does not end', 'scope.ts', ['  dispose(): void {\n    this.end();', '  dispose(): void {']],
  ['RD-14 1', 'a scope does not end the ones inside', 'scope.ts', ['    for (const scope of inner ?? []) {\n      scope.end();', '    for (const scope of inner ?? []) {\n      void scope;']],
  ['RD-14 2', 'runtime starts when the instance is made', 'instance.ts', ['block.mount.start(block, () => {', '((_: unknown, go: () => void) => {\n          go();\n        })(block, () => {']],
  ['RD-14 2', 'the parent starts first', 'updates.ts', ['    if (!around.has(instance)) {', '    if (!instance.outer || instance) {'], ['of [...runtimes]) {', 'of [...runtimes].toReversed()) {']],
  ['RD-14 2', 'the order is the one by height', 'updates.ts', ['    if (!around.has(instance)) {', '    if (HEIGHTS.get(instance) === lowest) {'], ['  quietRounds = 0;\n\n  for (const [instance, run]', '  quietRounds = 0;\n  const lowest = Math.min(...[...runtimes.keys()].map((instance) => HEIGHTS.get(instance)!));\n\n  for (const [instance, run]'], ["import { engineEffect", "import { HEIGHTS } from './instance.ts';\nimport { engineEffect"], { file: 'instance.ts', from: 'export function instance(', to: 'export const HEIGHTS = new WeakMap<object, number>();\nlet height = 0;\n\nexport function instance(' }, { file: 'instance.ts', from: '      let refs: unknown;', to: '      let refs: unknown;\n      const outerHeight = height;\n      height = 0;' }, { file: 'instance.ts', from: '      return block;', to: '      HEIGHTS.set(block, height);\n      height = Math.max(outerHeight, height + 1);\n      return block;' }],
  ['RD-14 2', 'the count does not start again after a runtime', 'updates.ts', ['  quietRounds = 0;\n\n  for (const [instance, run]', '  for (const [instance, run]']],
  ['RD-14 2', 'an ended instance starts', 'updates.ts', ['      if (!instance.ended) {', '      if (instance) {']],
  ['RD-14 3', 'no batch around runtime', 'instance.ts', ['batch(() => {', CALL]],
  ['RD-14 3', 'runtime subscribes', 'instance.ts', ['untracked(() => {', CALL]],
  ['RD-14 4', 'the effects of runtime are not captured', 'effect.ts', ['    captured[Symbol.dispose]();', '    void captured;']],
  ['RD-14 4', 'a run has no scope', 'effect.ts', ['      endInner();', '      void endInner;']],
  ['RD-14 5, 6', 'the returned function runs before the removal', 'root.ts', ['      this.#host.replaceChildren();\n', ''], ['          this.scope.end();\n', '          this.scope.end();\n          this.#host.replaceChildren();\n']],
  ['RD-14 5, 6', 'the returned function runs twice', 'scope.ts', ['    for (const stop of this.#stops ?? []) {\n      runReported(stop);', '    for (const stop of this.#stops ?? []) {\n      runReported(stop);\n      runReported(stop);']],
  ['RD-14 7', 'an error is reported at once', 'updates.ts', ['    failures.set(run, { owner, error });', '    void owner;\n    reportError(error);']],
  ['RD-14 7', 'a later runtime starts at once', 'updates.ts', ['  runtimes.set(instance, run);', '  void instance;\n  run();']],
  ['RD-14 7', 'one quiet round is enough', 'updates.ts', ['quietRounds < 2', 'quietRounds < 1']],
  ['RD-14 7', 'the error of an ended owner is reported', 'updates.ts', ['    if (!owner.ended) {\n      reportError(error);', '    if (owner) {\n      reportError(error);']],
  ['RD-14 8, 11', "a kept row's item is not updated", 'scope.ts', ['    this.#item!.value = item;', '    void item;']],
  ['RD-14 8, 10', 'a value is written at once', 'bindings.ts', ['    writeLater(this);', '    void writeLater;\n    this.writeLast();']],
  ['RD-14 8, 10', 'an element has one effect', 'bindings.ts', ['  connect(block, source, new AttributePart(block.nodes.element(), name));', '  const element = block.nodes.element();\n  const part = new AttributePart(element, name);\n  connect(block, source, {\n    hydrate(value) {\n      part.hydrate(value);\n    },\n    write(value) {\n      part.write(value);\n      REWRITES.get(element)?.();\n    },\n  });'], ['    block.addEditable(target);', '    block.addEditable(target);\n    REWRITES.set(element, () => {\n      target.writeLast();\n    });'], ['/** A place that keeps', 'const REWRITES = new WeakMap<Element, () => void>();\n\n/** A place that keeps']],
  ['RD-14 8, 10', 'a removed row gets the write of its value', 'updates.ts', ['      if (!write.owner.ended) {', '      if (write) {']],
  ['RD-14 9', 'only the first node of a group is inserted', 'scope.ts', ['    this.nodes = nodes;', "    this.nodes = new Proxy(nodes, {\n      get(target, key) {\n        const value = Reflect.get(target, key === 'root' && target instanceof FreshNodes ? 'first' : key) as unknown;\n        return typeof value === 'function' ? (value.bind(target) as unknown) : value;\n      },\n    });"], ["import type { Row, TemplateNodes } from '@opastinjs/parts';", "import { FreshNodes, type Row, type TemplateNodes } from '@opastinjs/parts';"]],
  ['RD-14 9', 'the same fragment is made again', 'bindings.ts', ['    if (value !== this.#shown) {', '    if (value !== this.#shown || value) {']],
  ['RD-14 12, RD-9 3', 'what threw does not end', 'fragment.ts', ['    block.end();\n    throw error;', '    throw error;']],
  ['RD-14 12', 'the first attempt of a repair starts', 'root.ts', ['        if (!block.ended) {', '        if (block) {']],
  ['RD-14 12', 'the first attempt of the host does not end', 'hydrate.ts', ['      attempt?.end();\n', '']],
  ['RD-14 12', 'a component without a root element repairs itself', 'hydration.ts', [' ||\n        !(new FreshNodes(template).root instanceof Element)', '']],
  ['RD-14 12', 'a text is taken for the element of a component', 'hydration.ts', ['        !(start instanceof Element) ||\n', ''], ['      start.replaceWith(', '      (start as ChildNode).replaceWith(']],
  ['RD-14 12', 'the nodes after the last hole are not compared', 'fragment.ts', ['      (nodes as ServerNodes).end();', '      void (nodes as ServerNodes);']],
  ['RD-14 12', 'the end of the host is not compared', 'hydrate.ts', ['      hydration.finish();\n', '']],
  ['RD-14 12', 'a mismatch renders everything again', 'hydration.ts', ['        !(error instanceof Mismatch) ||', '        error ||']],
  ['RD-14 13', 'the first map of elements stays', 'refs.ts', ['    subscribeTo(this.#version);\n', '    void subscribeTo;\n']],
  ['RD-14 13', 'the order of the rows is not followed', 'refs.ts', ['      keys.some((key, index) => key !== last[index])', '      !last']],
  ['RD-14 13', 'the ref of a condition stays', 'refs.ts', ['      this.#current.value = [...this.#elements].at(-1) ?? null;', '']],
  ['RD-14 13', 'the order goes before the rows', 'bindings.ts', ['      part.write(items);\n      orderRefs(items);', '      orderRefs(items);\n      part.write(items);']],
  ['RD-14 16', '< is not escaped', 'render-to-string.ts', [".replaceAll('<', String.raw`" + BACKSLASH + 'u003c`)', '']],
  ['RD-14 15, RD-4 3', 'document is read at load', 'context.ts', ['export function createUse(', 'export const title: string = document.title;\n\nexport function createUse(']],
  ['RD-14 17', 'component has a value', 'index.ts', ['export declare function component<P = {}, M = {}, R = {}>(\n  definition: ComponentDefinition<P, M, R>,\n): Component<P>;', 'export function component<P = {}, M = {}, R = {}>(\n  definition: ComponentDefinition<P, M, R>,\n): Component<P> {\n  return definition as unknown as Component<P>;\n}']],
  ['RD-14 21', 'mount needs the mismatch', 'fragment.ts', ["import { FreshNodes, type", "import { Mismatch, FreshNodes, type"], ['    block.end();\n', '    block.end();\n    if (error instanceof Mismatch) reportError(error);\n']],
  ['RD-14 21', 'the string needs an effect', 'render-to-string.ts', ["import { isSignal }", "import { effect } from './effect.ts';\nimport { isSignal }"], ['  const model = Object.fromEntries(', '  if (!view) effect(() => {});\n  const model = Object.fromEntries(']],
  ['RD-3 1', 'a copied field follows its prop', 'instance.ts', ['isSignal(value) ? value : signal(value)', '(isSignal(value) ? value : Object.hasOwn(props, name) ? props[name] : signal(value)) as Signal']],
  ['RD-3 3', 'a new key keeps the component', 'bindings.ts', ['    subscribeTo(current);\n', '    void current;\n']],
  ['RD-14 14', 'an omitted prop is nothing', 'instance.ts', ['Object.create(MISSING_PROPS)', 'Object.create(null)']],
  ['RD-9 2', 'a later error goes on', 'updates.ts', ['    failures.set(run, { owner, error });\n    wait();', '    void [owner, wait];\n    throw error;']],
  ['RD-9 5', 'an error stays after a later success', 'updates.ts', ['    failures.delete(run);\n  }\n\n  try {', '    void 0;\n  }\n\n  try {']],
  ['RD-9 4', 'an error in runtime is not reported', 'updates.ts', ['  } catch (error) {\n    reportError(error);', '  } catch (error) {\n    void error;']],
  ['RD-9 2', 'an error in a view is not reported', 'updates.ts', ['    if (!owner.ended) {\n      reportError(error);', '    if (!owner.ended) {\n      void error;']],
  ['RD-9 7', 'a repair is not reported', 'hydration.ts', ['        reportError(error);', '        void error;']],
  ['RD-9 7', 'a repair of the host is not reported', 'hydrate.ts', ['      reportError(error);\n', '']],
  ['RD-9 7', 'a dropped repair is reported', 'hydration.ts', ['      if (!ended) {', '      if (!ended || ended) {']],
  ['RD-10 1', 'the events come before the last runtime', 'root.ts', ['    for (const run of waiting) {\n      run();\n    }\n\n    dispatchInput(changed);', '    for (const run of waiting) {\n      if (run === waiting.at(-1)) dispatchInput(changed);\n      run();\n    }']],
  ['RD-10 1', 'the events do not bubble', 'root.ts', ["new Event('input', { bubbles: true })", "new Event('input')"], ["new Event('change', { bubbles: true })", "new Event('change')"]],
  ['RD-10 1', 'a dropped element gets the events', 'hydration.ts', ['      .filter(([, { ended }]) => !ended)\n', '']],
  ['RD-10 2', 'nothing is told at pageshow', 'root.ts', ['        dispatchInput(elements);\n', '']],
  ['RD-10 2', 'each pageshow counts', 'root.ts', ['{ once: true, signal', '{ signal']],
  // It survives: nothing but memory shows it, because the ended scope has no fields left.
  ['RD-10 2', 'the listener stays after the end', 'root.ts', ['      listening.abort();\n', '']],
  ['RD-11 1', 'a signal of a context is wrapped', 'instance.ts', ['isSignal(value) ? value : signal(value)', 'signal(isSignal(value) ? value.peek() : value)']],
  ['RD-11 3', 'undefined counts as not provided', 'context.ts', ['values.has(context) ? (values.get(context) as T) : context.fallback', '(values.get(context) as T) ?? context.fallback']],
  ['RD-14 3', 'mount subscribes the effect around it', 'mount.ts', ['untracked(() => {', CALL]],
  ['RD-14 3', 'hydrate subscribes the effect around it', 'hydrate.ts', ['untracked(() => {', CALL]],
  ['RD-14 8', 'a fragment subscribes its place', 'bindings.ts', ['    untracked(apply);', '    apply();']],
];

let survived = 0;

for (const [property, name, file, ...changes] of WITNESSES) {
  if (only && name !== only) {
    continue;
  }

  const sources = new Map();

  try {
    for (const change of changes) {
      const [from, to] = Array.isArray(change) ? change : [change.from, change.to];
      const url = new URL(`src/${change.file ?? file}`, root).pathname;
      const source = readFileSync(url, 'utf8');

      if (!sources.has(url)) {
        sources.set(url, source);
      }

      if (source.split(from).length !== 2) {
        throw new Error(`${name}: the text to change is there ${source.split(from).length - 1} times: ${from}`);
      }

      writeFileSync(url, source.replace(from, () => to));
    }

    run('just', 'build');
    const { stdout, stderr, status } = run('just', 'test', '--reporter=default', ...files);
    const rows = [...new Set(`${stdout}\n${stderr}`.split('\n').filter((line) => line.startsWith(' FAIL ')))].map((line) => line.replace(/^ FAIL\s+(?:\|[^|]*\|\s*)?tests\//, '').replace(/:\d+(?::\d+)? >/, ' >'));
    survived += status === 0 ? 1 : 0;
    console.log(`${status === 0 ? 'SURVIVED' : 'fails'} | ${property} | ${name} | ${status === null ? 'no end' : `${rows.length} rows`}`);

    for (const row of rows.slice(0, 3)) {
      console.log(`    ${row}`);
    }
  } finally {
    for (const [url, source] of sources) {
      writeFileSync(url, source);
    }
  }
}

run('just', 'build');
console.log(`${survived} survived`);
