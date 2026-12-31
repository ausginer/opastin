import type { Route } from './router/Router.js';

/** One table for the server and the browser. Each passes its own way to open a screen. */
export const routes = <T>(open: (screen: 'search' | 'country', params: Record<string, string | undefined>) => Promise<T>): ReadonlyArray<Route<T>> => [
  { path: '/', action: ({ url }) => open('search', { query: url.searchParams.get('q') ?? '' }) },
  { path: '/country/:code', action: ({ result }) => open('country', result.pathname.groups) },
];
