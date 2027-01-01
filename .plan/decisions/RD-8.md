#### RD-8 — Data that arrives later is a model field that `runtime` writes

2027-01-01. Unimplemented: #6 implements it, by the [plan](../runtime-plan.md). **Implemented** by #15.

**Decision.** `init` gives a field the state that it has before the data is there, and the view shows that state. `runtime` loads the data and writes the field. There is no waiting component, no asynchronous `init` and no function for loading.

```tsx
export const Reader = component({
  init: (_: { id: string }) => ({ text: 'loading' as Text | 'loading' | 'failed' }),
  view: (_, { text }) => (
    <main>
      {text === 'loading' && <p>Loading</p>}
      {text === 'failed' && <p>The text can't be read</p>}
      {typeof text === 'object' && text.sentences.map((s) => <p key={s.id}>{s.finnish}</p>)}
    </main>
  ),
  runtime: ({ id }, { text }) => {
    effect(() => {
      const loading = new AbortController();
      text.value = 'loading';
      readText(id.value, loading.signal).then(
        (value) => {
          if (!loading.signal.aborted) text.value = value;
        },
        () => {
          if (!loading.signal.aborted) text.value = 'failed';
        },
      );
      return () => loading.abort();
    });
  },
});
```

**The example was corrected** on 2027-01-01, after the [feature proof](../reviews/runtime-1/feature-proof-reviewer.md) of #6. It had a field `text` and a field `failed`, and nothing set `failed` back. So after a failed load and then a good one, the page showed the error beside the text. One field holds one state at a time, and each load starts with _loading_, so the text of the last `id` isn't shown for the next one. No property changed.

##### RD-8 §Properties

1. **The server's HTML shows the state before the data,** and hydration finds the same state, because both come from `init`. So the page around the reader can also be made once, at build time.
2. **The states are the author's.** _Not read yet_, _there is none_ and _it failed_ are different things to show, so they are different values.
3. **A load ends with its effect:** when a prop that it reads changes, and when the instance ends. The author passes the `AbortSignal` on, and checks it before he writes.
4. **An asynchronous `runtime` is a type error.** It returns a promise, and not the function that runs at the end.
5. **A condition's branch can be a list by itself,** as in the example.
6. **Data that arrives in pieces,** such as one translation after another, is a new array in which one item is replaced. Only the places of that item are written.

**Why no mechanism.** The first application loads a text from the device, gets translations one after another and follows speech. Each of these is a change of state at some time, which is what the model is for. The view already shows a state by a condition, and the types make the author handle the missing text. A mechanism for the first load would leave the other two as they are.

**What lost:**

- **An asynchronous `init`, or a component that waits for its children.** The server can't read the device, so it would show the waiting state in any case, and `init` would no longer be the same on both sides (`repo:RD-2` property 4).
- **A fourth function for loading.** It would hide one effect, and it has no answer for pieces and for speech.
- **A helper of the package.** `@preact/signals-core` has one since 1.15: `asyncComputed` keeps the last value, tells _pending_ and _failed_, and ignores a load that was overtaken. An application can use it, and it ends with the instance (`repo:RD-21` property 4). Its authors call it experimental, so the package doesn't build on it.

**Read** ([runtime-1](../checks/runtime-1/)).

- Without the check of the `AbortSignal`, a slow first load replaces the text of a faster second one. With the check, or with `asyncComputed`, the last one stays.
- In Chromium, with the code of `parts` at `3de0038` and three effects per sentence, on a machine that had other work:

| Operation, median | 500 sentences | 5,000 sentences |
| --- | --- | --- |
| Show the text, script alone | 16 ms | 46 to 145 ms |
| Show the text, with layout | 46 to 52 ms | 230 to 700 ms |
| One translation arrives, with layout | 0.7 ms | 5 to 8 ms |
| The current sentence moves, compared in each row | 0.1 to 0.2 ms | 0.7 ms |

So frequent small updates need nothing special. Showing a very long text at once is mostly layout, which the application avoids by showing a chapter at a time or with `content-visibility`.
