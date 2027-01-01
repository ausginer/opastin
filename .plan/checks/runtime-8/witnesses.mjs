// Applies one change to the source at a time, runs the package's tests, and prints
// the rows that fail. It restores each file. Run it from the repository's root, after
// a build of `parts`:
//   node .plan/checks/runtime-8/witnesses.mjs [chromium|firefox|webkit] [name] [test file]
// SHARD=1/3 takes every third change, from the first one on. DRY=1 only looks for the texts.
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
const RETURNED_CALL = '((go: () => () => void) => go())(() => {';

// property, name, file, [from, to] ..., and { file, from, to } for a change of another file
const WITNESSES = [
  ['RD-21 1', 'a removed row does not end', 'scope.ts', ['  dispose(): void {\n    this.end();', '  dispose(): void {']],
  ['RD-21 1', 'a scope does not end the ones inside', 'scope.ts', ['    for (const scope of inner ?? []) {\n      scope.end();', '    for (const scope of inner ?? []) {\n      void scope;']],
  ['RD-21 2', 'runtime starts when the instance is made', 'instance.ts', ['block.mount.start(block, () => {', '((_: unknown, go: () => void) => {\n          go();\n        })(block, () => {']],
  ['RD-21 2', 'the parent starts first', 'updates.ts', ['    if (!around.has(instance)) {', '    if (!instance.outer || instance) {'], ['of [...runtimes]) {', 'of [...runtimes].toReversed()) {']],
  ['RD-21 2', 'the order is the one by height', 'updates.ts', ['    if (!around.has(instance)) {', '    if (HEIGHTS.get(instance) === lowest) {'], ['  quietRounds = 0;\n\n  for (const [instance, run]', '  quietRounds = 0;\n  const lowest = Math.min(...[...runtimes.keys()].map((instance) => HEIGHTS.get(instance)!));\n\n  for (const [instance, run]'], ["import { engineEffect", "import { HEIGHTS } from './instance.ts';\nimport { engineEffect"], { file: 'instance.ts', from: 'export function instance(', to: 'export const HEIGHTS = new WeakMap<object, number>();\nlet height = 0;\n\nexport function instance(' }, { file: 'instance.ts', from: '      let refs: unknown;', to: '      let refs: unknown;\n      const outerHeight = height;\n      height = 0;' }, { file: 'instance.ts', from: '      return block;', to: '      HEIGHTS.set(block, height);\n      height = Math.max(outerHeight, height + 1);\n      return block;' }],
  ['RD-21 2', 'the count does not start again after a runtime', 'updates.ts', ['  quietRounds = 0;\n\n  for (const [instance, run]', '  for (const [instance, run]']],
  ['RD-21 2', 'an ended instance starts', 'updates.ts', ['      if (!instance.ended) {', '      if (instance) {']],
  ['RD-21 3', 'no batch around runtime', 'instance.ts', ['batch(() => {', CALL]],
  ['RD-21 3', 'the end of an update subscribes', 'updates.ts', ['  untracked(settle);\n});', '  settle();\n});']],
  ['RD-21 4', 'the effects of runtime are not captured', 'effect.ts', ['    captured[Symbol.dispose]();', '    void captured;']],
  ['RD-21 4', 'a run has no scope', 'effect.ts', ['      endInner();', '      void endInner;']],
  ['RD-21 5, 6', 'the returned function runs before the removal', 'root.ts', ['          this.#host.replaceChildren();\n          this.scope.end();\n', '          this.scope.end();\n          this.#host.replaceChildren();\n']],
  ['RD-21 5, 6', 'the returned function runs twice', 'scope.ts', ['    for (const stop of this.#stops ?? []) {\n      runReported(stop);', '    for (const stop of this.#stops ?? []) {\n      runReported(stop);\n      runReported(stop);']],
  ['RD-21 7', 'an error is reported at once', 'updates.ts', ['    failures.set(run, { owner, error });', '    void owner;\n    reportError(error);']],
  ['RD-21 7', 'a later runtime starts at once', 'updates.ts', ['  runtimes.set(instance, run);', '  void instance;\n  run();']],
  ['RD-21 7', 'one quiet round is enough', 'updates.ts', ['quietRounds < 2', 'quietRounds < 1']],
  ['RD-21 7', 'the error of an ended owner is reported', 'updates.ts', ['    if (!owner.ended) {\n      reportError(error);', '    if (owner) {\n      reportError(error);']],
  ['RD-21 8, 11', "a kept row's item is not updated", 'scope.ts', ['    this.#item!.value = item;', '    void item;']],
  ['RD-21 8, 10', 'a value is written at once', 'bindings.ts', ['    writeLater(this);', '    void writeLater;\n    this.writeLast();']],
  ['RD-21 8, 10', 'an element has one effect', 'bindings.ts', ['  connect(block, source, new AttributePart(block.nodes.element(), name));', '  const element = block.nodes.element();\n  const part = new AttributePart(element, name);\n  connect(block, source, {\n    hydrate(value) {\n      part.hydrate(value);\n    },\n    write(value) {\n      part.write(value);\n      REWRITES.get(element)?.();\n    },\n  });'], ['    block.addEditable(target);', '    block.addEditable(target);\n    REWRITES.set(element, () => {\n      target.writeLast();\n    });'], ['/** A place that keeps', 'const REWRITES = new WeakMap<Element, () => void>();\n\n/** A place that keeps']],
  ['RD-21 8, 10', 'a removed row gets the write of its value', 'updates.ts', ['      if (!write.owner.ended) {', '      if (write) {']],
  ['RD-21 9', 'only the first node of a group is inserted', 'scope.ts', ['    this.nodes = nodes;', "    this.nodes = new Proxy(nodes, {\n      get(target, key) {\n        const value = Reflect.get(target, key === 'root' && target instanceof FreshNodes ? 'first' : key) as unknown;\n        return typeof value === 'function' ? (value.bind(target) as unknown) : value;\n      },\n    });"], ["import type { Row, TemplateNodes } from '@opastinjs/parts';", "import { FreshNodes, type Row, type TemplateNodes } from '@opastinjs/parts';"]],
  ['RD-21 9', 'the same fragment is made again', 'bindings.ts', ['    if (value !== this.#shown) {', '    if (value !== this.#shown || value) {']],
  ['RD-21 12, RD-22 3', 'what threw does not end', 'fragment.ts', ['    block.end();\n    throw error;', '    throw error;']],
  ['RD-21 12', 'the first attempt of a repair starts', 'root.ts', ['        if (!block.ended) {', '        if (block) {']],
  ['RD-21 12', 'the first attempt of the host does not end', 'hydrate.ts', ['        attempt?.end();\n', '']],
  ['RD-21 12', 'a component without a root element repairs itself', 'hydration.ts', [' ||\n        !(new FreshNodes(template).root instanceof Element)', '']],
  ['RD-21 12', 'a text is taken for the element of a component', 'hydration.ts', ['        !(start instanceof Element) ||\n', ''], ['      start.replaceWith(', '      (start as ChildNode).replaceWith(']],
  ['RD-21 12', 'the nodes after the last hole are not compared', 'fragment.ts', ['      (nodes as ServerNodes).end();', '      void (nodes as ServerNodes);']],
  ['RD-21 12', 'the end of the host is not compared', 'hydrate.ts', ['        hydration.finish();\n', '']],
  ['RD-21 12', 'a mismatch renders everything again', 'hydration.ts', ['        !(error instanceof Mismatch) ||', '        error ||']],
  ['RD-21 13', 'the first map of elements stays', 'refs.ts', ['    subscribeTo(this.#version);\n', '    void subscribeTo;\n']],
  ['RD-21 13', 'the order of the rows is not followed', 'refs.ts', ['      keys.some((key, index) => key !== last[index])', '      !last']],
  ['RD-21 13', 'the ref of a condition stays', 'refs.ts', ['      this.#current.value = [...this.#elements].at(-1) ?? null;', '']],
  ['RD-21 13', 'the order goes before the rows', 'bindings.ts', ['      part.write(items);\n      orderRefs(items);', '      orderRefs(items);\n      part.write(items);']],
  ['RD-21 16', '< is not escaped', 'render-to-string.ts', [".replaceAll('<', String.raw`" + BACKSLASH + 'u003c`)', '']],
  ['RD-21 15, RD-4 3', 'document is read at load', 'context.ts', ['export function createUse(', 'export const title: string = document.title;\n\nexport function createUse(']],
  ['RD-21 17', 'component has a value', 'index.ts', ['export declare function component<P = {}, M = {}, R = {}>(\n  definition: ComponentDefinition<P, M, R>,\n): Component<P>;', 'export function component<P = {}, M = {}, R = {}>(\n  definition: ComponentDefinition<P, M, R>,\n): Component<P> {\n  return definition as unknown as Component<P>;\n}']],
  ['RD-21 21', 'mount needs the mismatch', 'fragment.ts', ["import { FreshNodes, type", "import { Mismatch, FreshNodes, type"], ['    block.end();\n', '    block.end();\n    if (error instanceof Mismatch) reportError(error);\n']],
  ['RD-21 21', 'the string needs an effect', 'render-to-string.ts', ["import { isSignal }", "import { effect } from './effect.ts';\nimport { isSignal }"], ['  const model = Object.fromEntries(', '  if (!view) effect(() => {});\n  const model = Object.fromEntries(']],
  ['RD-3 1', 'a copied field follows its prop', 'instance.ts', ['isSignal(value) ? value : signal(value)', '(isSignal(value) ? value : Object.hasOwn(props, name) ? props[name] : signal(value)) as Signal']],
  ['RD-3 3', 'a new key keeps the component', 'bindings.ts', ['    subscribeTo(current);\n', '    void current;\n']],
  ['RD-21 14', 'an omitted prop is nothing', 'instance.ts', ['Object.create(MISSING_PROPS)', 'Object.create(null)']],
  ['RD-22 2', 'a later error goes on', 'updates.ts', ['    failures.set(run, { owner, error });\n    wait();', '    void [owner, wait];\n    throw error;']],
  ['RD-22 5', 'an error stays after a later success', 'updates.ts', ['    failures.delete(run);\n  }\n\n  try {', '    void 0;\n  }\n\n  try {']],
  ['RD-22 4', 'an error in runtime is not reported', 'updates.ts', ['  } catch (error) {\n    reportError(error);', '  } catch (error) {\n    void error;']],
  ['RD-22 2', 'an error in a view is not reported', 'updates.ts', ['    if (!owner.ended) {\n      reportError(error);', '    if (!owner.ended) {\n      void error;']],
  ['RD-22 7', 'a repair is not reported', 'hydration.ts', ['        reportError(error);', '        void error;']],
  ['RD-22 7', 'a repair of the host is not reported', 'hydrate.ts', ['        reportError(error);\n', '']],
  ['RD-22 7', 'a dropped repair is reported', 'hydration.ts', ['      if (!block.ended) {', '      if (block) {']],
  ['RD-23 1', 'the events come before the last runtime', 'root.ts', ['    for (const run of waiting) {\n      run();\n    }\n\n    dispatchInput(changed);', '    for (const run of waiting) {\n      if (run === waiting.at(-1)) dispatchInput(changed);\n      run();\n    }']],
  ['RD-23 1', 'the events do not bubble', 'root.ts', ["new Event('input', { bubbles: true })", "new Event('input')"], ["new Event('change', { bubbles: true })", "new Event('change')"]],
  ['RD-23 1', 'a dropped element gets the events', 'hydration.ts', ['      .filter(([, { ended }]) => !ended)\n', '']],
  ['RD-23 2', 'nothing is told at pageshow', 'root.ts', ['        dispatchInput(elements);\n', '']],
  ['RD-23 2', 'each pageshow counts', 'root.ts', ['{ once: true, signal', '{ signal']],
  // It survives: nothing but memory shows it, because the ended scope has no fields left.
  ['RD-23 2', 'the listener stays after the end', 'root.ts', ['      listening.abort();\n', '']],
  ['RD-11 1', 'a signal of a context is wrapped', 'instance.ts', ['isSignal(value) ? value : signal(value)', 'signal(isSignal(value) ? value.peek() : value)']],
  ['RD-11 3', 'undefined counts as not provided', 'context.ts', ['values.has(context) ? (values.get(context) as T) : context.fallback', '(values.get(context) as T) ?? context.fallback']],
  ['RD-21 3', 'mount subscribes the effect around it', 'mount.ts', ['untracked(() => {', RETURNED_CALL]],
  ['RD-21 3', 'hydrate subscribes the effect around it', 'hydrate.ts', ['untracked(() => {', RETURNED_CALL]],
  ['RD-21 3', 'the end of a host subscribes', 'root.ts', ['        untracked(() => {', '        ((go: () => void) => {\n          go();\n        })(() => {']],
  ['RD-21 3', 'the end of a host is not a batch', 'root.ts', ['      batch(() => {', '      ((go: () => void) => {\n        go();\n      })(() => {']],
  ['RD-21 2', 'the runtimes run in the round of the writes', 'updates.ts', ['    if (hasNextRound) {\n      return;', '    if (hasNextRound && !round) {\n      return;']],
  ['RD-21 2', 'waiting does not start the count again', 'updates.ts', ['function wait(): void {\n  quietRounds = 0;\n\n', 'function wait(): void {\n']],
  ['RD-22 3', 'a place that fails subscribes to nothing', 'bindings.ts', ['          block.mount.repeatFailedReads();', '          void block;']],
  ['RD-22 3', 'a place that fails subscribes only to the innermost read', 'root.ts', ['    for (const read of reads) {', '    for (const read of reads.slice(0, 1)) {']],
  ['RD-22 3', 'a step notes no read', 'bindings.ts', ['          block.mount.noteFailedRead(source as () => T);\n', '']],
  ['RD-22 3', 'an instance notes no read', 'instance.ts', ['        outer.mount.noteFailedRead(() =>\n          createModel(component, props, outer.mount.use),\n        );\n', '']],
  ['RD-22 3', 'init does not subscribe to the props', 'instance.ts', ['[name, prop.value]', '[name, prop.peek()]']],
  // It survives when the later failure reads the same signals. Only an extra try shows it.
  ['RD-22 3', 'the reads of a repair stay', 'root.ts', ['    this.#failedReads = [];\n\n    for (const run of waiting)', '    for (const run of waiting)']],
  ['RD-22 4', 'the error of an effect stays after its end', 'effect.ts', ['      forgetFailure(runOnce);\n', '      void forgetFailure;\n']],
  ['RD-22 2', 'no repair is undone', 'hydrate.ts', ['      hydration.undoRepairs();\n', '']],
  ['RD-22 2', 'a repair is undone only after the first attempt', 'hydrate.ts', ['      hydration.undoRepairs();\n', ''], ['          throw error;', '          hydration.undoRepairs();\n          throw error;']],
  // It survives, and it has to: each repair puts back an element of its own.
  ['RD-22 2', 'the repairs are undone in the other order', 'hydration.ts', ['{ block, element } of this.#repairs)', '{ block, element } of this.#repairs.toReversed())']],
  ['RD-23 1', 'each element that differs gets the events', 'root.ts', ['  const targets = new Set(Array.from(elements, findTarget));', '  void findTarget;\n  const targets = new Set(elements);']],
  ['RD-23 1', 'an option gets the events', 'root.ts', ["    return element.closest('select');", '    return element;']],
  ['RD-23 1', 'a radio button that lost the choice gets the events', 'root.ts', ['    !element.checked\n', '    !element\n']],
  ['RD-23 1', 'a select gets the events for each option', 'root.ts', ['new Set(Array.from(elements, findTarget))', 'Array.from(elements, findTarget)']],
  ['RD-23 1', 'an element is chosen after the events of the one before', 'root.ts', ['  const targets = new Set(Array.from(elements, findTarget));', '  const targets = (function* () {\n    const seen = new Set<Element | null>();\n\n    for (const element of elements) {\n      const target = findTarget(element);\n\n      if (!seen.has(target)) {\n        seen.add(target);\n        yield target;\n      }\n    }\n  })();']],
  ['RD-21 8', 'a fragment subscribes its place', 'bindings.ts', ['    untracked(apply);', '    apply();']],
];

const [shard, shards] = (process.env.SHARD ?? '1/1').split('/').map(Number);
let survived = 0;

for (const [index, [property, name, file, ...changes]] of WITNESSES.entries()) {
  if ((only && name !== only) || index % shards !== shard - 1) {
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

    if (process.env.DRY) {
      continue;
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
