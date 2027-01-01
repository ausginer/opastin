// A batch changes the limits of a range and its value. When is the value written, and what else does that touch?
// SIGNALS=<the module of @preact/signals-core> node waiting-value.mjs, from a checkout.
// The element is a stand-in that limits its value as a range does. checks/parts-4 reads the same order with a real one.
import { AttributePart, PropertyPart } from '../../../packages/parts/src/index.ts';

const { batch, effect, signal, untracked } = await import(process.env.SIGNALS);
const VALUE = { kind: 'property', name: 'value', server: { attribute: 'value' }, editable: true };
const print = (name, value) => console.log(name.padEnd(58), JSON.stringify(value));

class Range {
  #value = 50;
  #max = 100;
  className = '';
  writes = [];
  get value() { return String(this.#value); }
  set value(value) { this.#value = Math.min(value, this.#max); this.writes.push(value); }
  setAttribute(name, value) { if (name === 'max') { this.#max = Number(value); this.#value = Math.min(this.#value, this.#max); } else this.className = value; }
}

// The one signal and the one effect that already hold back errors and later `runtime`s.
const after = signal(0), waiting = [];
effect(() => { after.value; for (const { scope, run } of waiting.splice(0)) if (!scope.ended) untracked(run); });
const wait = (scope, run) => { waiting.push({ scope, run }); untracked(() => after.value++); };
const open = () => ({ ended: false, stops: [], end() { this.ended = true; for (const stop of this.stops) stop(); } });

const ways = {
  'an effect per hole, written at once': (scope, element, model, order) => {
    const parts = { max: new AttributePart(element, 'max'), class: new AttributePart(element, 'class'), value: new PropertyPart(element, VALUE) };
    for (const name of order) scope.stops.push(effect(() => { parts[name].write(model[name].value); }));
  },
  'an effect per element, the value last': (scope, element, model) => {
    const max = new AttributePart(element, 'max'), cls = new AttributePart(element, 'class'), value = new PropertyPart(element, VALUE);
    scope.stops.push(effect(() => { max.write(model.max.value); cls.write(model.class.value); value.write(model.value.value); }));
  },
  'an effect per hole, the value waits': (scope, element, model, order) => {
    const parts = { max: new AttributePart(element, 'max'), class: new AttributePart(element, 'class'), value: new PropertyPart(element, VALUE) };
    for (const name of order) scope.stops.push(effect(() => {
      const next = model[name].value;
      if (name === 'value') wait(scope, () => { parts.value.write(next); }); else parts[name].write(next);
    }));
  },
};
const LAST = ['max', 'class', 'value'], FIRST = ['value', 'max', 'class'];
const make = (value = '50', max = '100') => ({ max: signal(max), class: signal('a'), value: signal(value) });

for (const [way, bind] of Object.entries(ways)) {
  console.log(way);
  const start = (model, order = LAST) => { const scope = open(), element = new Range(); bind(scope, element, model, order); return { scope, element }; };
  for (const writes of [['max', 'value'], ['value', 'max']]) {
    const model = make(), { element } = start(model);
    batch(() => { for (const name of writes) model[name].value = { max: '200', value: '150' }[name]; });
    print('  a batch writes ' + writes.join(', then ') + '. The next line reads', element.value);
  }
  for (const [name, order] of [['last', LAST], ['first', FIRST]]) {
    print('  rendered with 150 of 200, the value\'s hole is ' + name, start(make('150', '200'), order).element.value);
    // A new row or branch is made inside an effect, where everything that waits comes after it.
    let made; const rows = signal(0); effect(() => { if (rows.value) untracked(() => { made = start(make('150', '200'), order); }); }); rows.value = 1;
    print('  the same in a new row', made.element.value);
  }
  {
    const model = make(), { element } = start(model);
    element.value = '70'; model.class.value = 'b';
    print('  the user chose 70, then another attribute changes', element.value);
  }
  {
    // The batch changes the value of a row and removes the row.
    const model = make(), rows = signal(true), { scope, element } = start(model); element.writes.length = 0;
    effect(() => { if (!rows.value) scope.end(); });
    batch(() => { rows.value = false; model.value.value = '60'; });
    print('  a row that the same batch removes gets', element.writes);
  }
}
{
  // What the wait costs: one batch changes the value of each of 5,000 fields.
  for (const way of ['an effect per hole, written at once', 'an effect per hole, the value waits']) {
    const models = Array.from({ length: 5000 }, () => make()), times = [];
    for (const model of models) ways[way](open(), new Range(), model, LAST);
    for (let round = 0; round < 60; round++) { const start = performance.now(); batch(() => { for (const model of models) model.value.value = String(round % 50); }); times.push(performance.now() - start); }
    print('5,000 values in one batch, ' + way.replace('an effect per hole, ', '') + ', median ms', Number(times.sort((a, b) => a - b)[30].toFixed(2)));
  }
}
