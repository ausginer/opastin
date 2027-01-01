/** A value that the caller of a render gives to every component in the tree. */
export type Context<T> = Readonly<{
  /** What `use` returns when the caller provides nothing. */
  fallback: T;
}>;

/** Reads a context in `init`. It returns the provided value itself. */
export type Use = <T>(context: Context<T>) => T;

/** A context with its value, from {@link provide}. */
export type Provided = readonly [context: Context<unknown>, value: unknown];

/**
 * Makes a context. Its value is a plain one. For a value that changes, put a
 * signal in it, and return that signal from `init` as a field of the model.
 *
 * @param fallback - The value when the caller provides nothing.
 */
export function createContext<T>(fallback: T): Context<T> {
  return { fallback };
}

/**
 * Gives a context its value, for the `contexts` of `renderToString`, `mount` and
 * `hydrate`.
 *
 * On the server, a signal in the value belongs to one request.
 */
export function provide<T>(context: Context<T>, value: T): Provided {
  return [context, value];
}

export function createUse(contexts: readonly Provided[] = []): Use {
  const values = new Map<Context<unknown>, unknown>(contexts);

  return <T>(context: Context<T>) =>
    values.has(context) ? (values.get(context) as T) : context.fallback;
}
