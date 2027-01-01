# @opastinjs/runtime

Components that render to HTML on the server and attach to it in the browser. In the browser, a signal changes only the places of the page that read it. The signals are those of [`@preact/signals-core`](https://github.com/preactjs/signals), which you install beside the package.

It isn't released, and the compiler that it needs doesn't exist yet. A component can't run without that compiler: the package declares `component` for the types, and exports no value of that name.

## A component

A reader shows a text that arrives after the page:

```tsx
import { component, effect } from '@opastinjs/runtime';
import { readText, type Text } from './texts.ts';

export const Reader = component({
  init: (_: { id: string }) => ({ text: null as Text | null, failed: false }),
  view: (_, { text, failed }) => (
    <main>
      {failed && <p>The text can't be read</p>}
      {text ? (
        text.sentences.map((s) => <p key={s.id}>{s.finnish}</p>)
      ) : (
        <p>Loading</p>
      )}
    </main>
  ),
  runtime: ({ id }, { text, failed }) => {
    effect(() => {
      const loading = new AbortController();
      readText(id.value, loading.signal).then(
        (value) => {
          if (!loading.signal.aborted) {
            text.value = value;
          }
        },
        () => {
          failed.value = !loading.signal.aborted;
        },
      );
      return () => {
        loading.abort();
      };
    });
  },
});
```

| Function | Where it runs | What it does |
| --- | --- | --- |
| `init` | On the server and in the browser, once per instance | Returns the model: the starting state |
| `view` | The same. In the browser, each expression runs again when a value that it reads changes | Returns the JSX for the props, the model and the refs |
| `runtime` | In the browser only, once per instance | Attaches listeners and changes the model |

- **`init` and `view` read plain values, and `runtime` gets signals.** Each prop and each field of the model is a signal there, also a prop that the parent left out.
- **The server's HTML shows the state of `init`.** So hydration finds the same state, and data that arrives later is a field that `runtime` writes.
- **Annotate the props in the first function of the call, and the refs in `view`.** Write `runtime` last, because its types come from the functions before it.
- **A field of the model that copies a prop keeps the prop's first value.** To follow the prop, write the field in an `effect` in `runtime`. To start again, give the component another `key`.
- **A view can be anything:** nothing, text, one element, several, a condition, a list or another component. Give a component one root element when its HTML may differ from the server's, because only then can it be [repaired alone](#when-the-html-doesnt-match).

For the JSX types, set `"jsx": "preserve"` and `"jsxImportSource": "@opastinjs/runtime"` in `tsconfig.json`. They know each element in `HTMLElementTagNameMap`, so also one that a library declares there. The elements of SVG aren't among them yet.

## On the server

```ts
import { renderToString, stringifyProps } from '@opastinjs/runtime';
import { Reader } from './Reader.tsx';

const props = { id: 'aamu' };
const page = `<!doctype html>
<html lang="en">
  <body>
    <div id="reader">${renderToString(Reader, props)}</div>
    <script type="application/json" id="props">${stringifyProps(props)}</script>
    <script type="module" src="/browser.js"></script>
  </body>
</html>`;
```

`renderToString` needs no DOM and gives the component's HTML alone. No white space may surround it in its element. `stringifyProps` makes text that can't end the `script` element.

## In the browser

```ts
import { hydrate } from '@opastinjs/runtime';
import { Reader } from './Reader.tsx';

const props = JSON.parse(document.querySelector('#props')!.textContent);
const end = hydrate(Reader, props, document.querySelector('#reader')!);
```

`hydrate` attaches the component to the HTML and keeps every element. `mount` takes the same arguments, renders the component fresh and replaces what the host holds. Both return a function that ends every instance and empties the host.

What the user typed or checked before `hydrate` stays. When every `runtime` has run, such a field gets an `input` and a `change` event, so an ordinary listener tells the model. The same happens at the first `pageshow`, for a form that the browser filled in again. A click before `hydrate` is lost.

### The life of an instance

- **`runtime` runs when the nodes of its instance are in the document.** A child's runs before its parent's. An instance that ends before its turn never runs it.
- **It is one batch and subscribes to nothing.** What it writes is in the document when the `runtime` of a component around it runs. It is also there for the next line of the code that set off the update, or that called `mount` or `hydrate`. When that code is inside a batch or an effect, this holds only after the batch or the effect has ended.
- **Two components that aren't inside each other can't rely on each other's writes,** such as two rows of a list. The `runtime` of one may run before the other's writes are in the document.
- **Every effect that it makes ends with the instance,** also one of `@preact/signals-core`, such as the one inside `asyncComputed`. An effect that a listener makes, or code after an `await`, runs until you call the function that `effect` returned.
- **It can return a function,** which runs once after the nodes have left the document.

### The limits of one update

An update is everything that one write or one batch sets off. `@preact/signals-core` sets two limits for it:

- **New components can't be inside each other to any depth.** The engine allows 100 rounds of effects in an update, and then each write of a signal throws. The limit is reached from about 26 to 34 levels of new components on, when the `runtime` of each writes. The writes that are refused are missing in the document, and the errors go to `reportError`. Lists inside each other use up rounds too. The number of rows doesn't count.
- **Use the package's `effect` to pass a change on from one signal to another.** The package can't see a plain `effect` of the engine run. When more than two of them pass a change on, one after the other, a parent's `runtime` can run before the change arrives, and an error of a branch that the change removes can be reported.

### Refs

```tsx
type Refs = {
  field: HTMLInputElement;
  failure: HTMLParagraphElement | null;
  rows: ReadonlyMap<number, HTMLLIElement>;
};
```

Put a ref on an element, such as `ref={refs.field}`. In `runtime`, `field` is the element. `failure` is inside a condition, so it is a signal of the element or `null`. `rows` is inside a list, so it is a signal of a `Map` from key to element, in the order of the rows.

A ref on a component is its root element. Use it only for a component whose view is always the same one element, because nothing checks it.

### Errors

- **An error in the first render leaves `mount`, `hydrate` and `renderToString`.** `mount` leaves the host as it was.
- **A later error goes to `reportError`,** and never to the code that wrote a signal. The place keeps what it shows until its expression gives a value again. The same holds for an error in `runtime`, in an `effect` and in the functions that they return.
- **Code that the same update removes reports nothing.** For example, a batch can empty a list and delete its rows' data. An expression in a row may then run once more without its data, and its error is dropped.

### When the HTML doesn't match

The component that doesn't match is rendered again and replaces its element, and the error goes to `reportError`. That is the nearest component around the difference whose view has one root element. When there is none, the whole host is rendered again. What the user typed in that part is lost.

## Contexts

A context gives a value to every component in a tree:

```tsx
import { component, createContext, hydrate, provide } from '@opastinjs/runtime';
import { signal, type Signal } from '@preact/signals-core';

const PlayerContext = createContext<{ position: Signal<number> }>({
  position: signal(0),
});

export const Subtitle = component({
  init: ({ lines }: { lines: readonly string[] }, use) => ({
    position: use(PlayerContext).position,
  }),
  view: ({ lines }, { position }) => <p>{lines[position]}</p>,
});

const player = { position: signal(0) };
hydrate(Subtitle, props, host, { contexts: [provide(PlayerContext, player)] });
```

`use` returns the provided value itself, or the fallback. A field that is a signal already stays that signal, so the view follows `player.position`. On the server, make the signals of a context for each request.

## What you guarantee

Nothing checks these conditions.

- The host is in the document. For `hydrate`, the component's HTML fills it.
- The custom elements of the views are defined before `mount` or `hydrate`.
- The root's props are values that JSON keeps, and the browser gets the same ones as the server. They don't change later.
- `init` gives the same result on both sides. So it reads no clock, no random number and no storage.
- `view` changes nothing.
- Two rows of a list don't have the same key.
- No text contains a NUL character or a lone surrogate.
- A URL in an attribute is safe. `javascript:` isn't filtered.
- The HTML parser keeps the nesting of the elements, also where a component is inside another. There is no `div` in a `p` and no `a` in an `a`, and a `tr` is in a `tbody`.
- A view has no `noscript`, and no expression inside `script`, `style` or `template`.
- `value` of a field gets what the field reads back unchanged, such as a string for an `input`.
- A listener that refuses what the user typed sets the element itself. A write that doesn't change a signal reaches no element.
