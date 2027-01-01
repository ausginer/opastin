// In which order do the effects of @preact/signals-core run, who gets their errors, and what ends with an owner?
// node effects.mjs, with @preact/signals-core installed where Node finds it.
import { asyncComputed, batch, computed, createModel, effect, signal, untracked } from '@preact/signals-core';

const print = (name, value) => console.log(name.padEnd(34), JSON.stringify(value));
const attempt = (run) => {
  try {
    run();
    return 'no error';
  } catch (error) {
    return error.message;
  }
};

// One effect per expression, and a scope for each branch and each row, as the prototype has them.
let owner;
function scope(run) {
  const own = { ended: false, effects: [] };
  const outer = owner;
  owner = own;
  try {
    untracked(run);
  } finally {
    owner = outer;
  }
  return () => {
    own.ended = true;
    for (const end of own.effects) end();
  };
}

// The binding that the plan proposes: an error waits until the effects that were notified have run.
const afterEffects = signal(0);
const waiting = [];
const reported = [];
effect(() => {
  afterEffects.value;
  for (const { own, error } of waiting.splice(0)) if (!own?.ended) reported.push(error.message);
});
const bindings = {
  plain: (run) => owner?.effects.push(effect(run)) ?? effect(run),
  waits: (run) => {
    const own = owner;
    const end = effect(() => {
      try {
        run();
      } catch (error) {
        waiting.push({ own, error });
        untracked(() => afterEffects.value++);
      }
    });
    own?.effects.push(end);
  },
};

for (const [name, bind] of Object.entries(bindings)) {
  // view: text && <p>{text.title}</p>
  {
    const text = signal({ title: 'a' });
    let end;
    bind(() => {
      const shown = Boolean(text.value);
      end?.();
      end = shown ? scope(() => bind(() => text.value.title)) : undefined;
    });
    print(`${name}: text && text.title`, attempt(() => (text.value = null)));
  }
  // view: (draft || text) && <p>{text?.title ...}</p>, where the condition reads text only after the branch did
  {
    const draft = signal('b');
    const text = signal({ title: 'a' });
    const shown = computed(() => Boolean(draft.value || text.value));
    let end;
    const log = [];
    bind(() => {
      const value = shown.value;
      end?.();
      end = value
        ? scope(() =>
            bind(() => {
              log.push(text.value ? 'title' : 'impossible');
              return text.value.title;
            }),
          )
        : undefined;
    });
    draft.value = '';
    print(`${name}: late condition`, { error: attempt(() => (text.value = null)), ran: log });
  }
  // view: ids.map((id) => <li>{byId.get(id).name}</li>), where a row and its data go in one batch
  {
    const byId = signal(new Map([[1, { name: 'one' }]]));
    const ids = signal([1]);
    const rows = new Map();
    bind(() => {
      for (const [id, end] of rows) if (!ids.value.includes(id)) end(rows.delete(id));
      for (const id of ids.value) if (!rows.has(id)) rows.set(id, scope(() => bind(() => byId.value.get(id).name)));
    });
    print(
      `${name}: a row and its data`,
      attempt(() =>
        batch(() => {
          ids.value = [];
          byId.value = new Map();
        }),
      ),
    );
  }
  // An expression that is still shown and throws: who hears of it, and do the others run?
  {
    const text = signal({ title: 'a' });
    let others = 0;
    bind(() => text.value.title);
    bind(() => {
      text.value;
      others++;
    });
    let lineAfterTheWrite = false;
    const thrown = attempt(() => {
      text.value = null;
      lineAfterTheWrite = true;
    });
    print(`${name}: a real error`, { thrown, lineAfterTheWrite, others });
  }
}
print('waits: reported in total', reported);

// Does an owner also end what signals-core makes itself?
{
  const source = signal(1);
  let runs = 0;
  let loads = 0;
  const Owner = createModel(() => {
    effect(() => {
      source.value;
      runs++;
    });
    asyncComputed(async () => {
      loads++;
      return source.value;
    });
    return {};
  });
  const own = untracked(() => new Owner());
  source.value = 2;
  const before = { runs, loads };
  own[Symbol.dispose]();
  source.value = 3;
  print('createModel ends its effects', { before, after: { runs, loads } });
}

// A prop changes while the first value still loads: which one stays?
{
  const id = signal('slow');
  const load = (name) => new Promise((done) => setTimeout(done, name === 'slow' ? 30 : 5, name));
  const own = signal(null);
  effect(() => {
    void load(id.value).then((value) => (own.value = value));
  });
  const guarded = signal(null);
  effect(() => {
    const loading = new AbortController();
    void load(id.value).then((value) => {
      if (!loading.signal.aborted) guarded.value = value;
    });
    return () => loading.abort();
  });
  const engine = asyncComputed(() => load(id.value));
  id.value = 'fast';
  await new Promise((done) => setTimeout(done, 60));
  print('the last load wins', { withoutCheck: own.value, withAbort: guarded.value, asyncComputed: engine.value });
}
