/**
 * Defines an error that is thrown when the resolving URL does not match any
 * pattern known by the router.
 *
 * This error cannot be handled by the {@link RouterOptions.errorHandler}. To
 * handle this error, you should create a route that consumes all possible URLs
 * and place it at the end of the routes list. This way, if the preceding routes
 * are unable to handle the URL, it will be handled by this route, and the
 * `NotFoundError` will never be thrown.
 *
 * @example
 * ```ts
 * const router = new Router<string>([
 *   {
 *     path: '/foo',
 *   },
 *   {
 *     action() { console.log('404: Page not found'); },
 *     path: '*',
 *   }
 * ]);
 *
 * await router.resolve('/foo/bar');
 * ```
 * The example above will print the following message in the console:
 * ```
 * 404: Page not found
 * ```
 *
 * @public
 */
export class NotFoundError extends Error {
    constructor(url, options) {
        super(url?.toString(), options);
    }
}
/**
 * The main class that creates a router instance.
 *
 * @typeParam T - The type of value returned by the {@link Route.action}.
 * @typeParam R - An extension of the Route type that provides specific data.
 * @typeParam C - An extension of the {@link RouterContext} type that provides
 * specific data. The data should be
 * {@link https://developer.mozilla.org/en-US/docs/Glossary/Serializable_object | serializable}
 *
 * @public
 */
export class Router {
    /**
     * {@inheritDoc RouterOptions.baseURL}
     */
    baseURL;
    /**
     * A list of routes that are used to resolve the URL.
     */
    routes;
    /**
     * The error handler that is invoked when an error is thrown during the
     * resolution process.
     *
     * @internal
     */
    #errorHandler;
    /**
     * Contains a map of URL patterns and the {@link RouterContext.branch | route branches}
     * associated with them.
     *
     * @internal
     */
    #patterns = new Map();
    /**
     * Constructs a router instance.
     *
     * @param routes - The root route or a list of routes.
     * @param optionsOrRouter - The optional parameter to customize the router
     * behavior. Can also be another router instance to create a new router based
     * on the existing one.
     */
    constructor(routes, optionsOrRouter = {}) {
        this.routes = Array.isArray(routes) ? routes : [routes];
        this.baseURL = new URL(optionsOrRouter.baseURL ?? '', globalThis.document?.baseURI);
        this.#errorHandler =
            // eslint-disable-next-line @typescript-eslint/unbound-method
            optionsOrRouter instanceof Router ? optionsOrRouter.#errorHandler : optionsOrRouter.errorHandler;
        for (const branch of this.#traverse(this.routes)) {
            const url = branch
                .map((r) => r.path.replace(/^\/*(.*?)\/*$/u, '$1'))
                .filter((p) => p)
                .join('/');
            const pattern = new URLPattern(url, String(this.baseURL));
            this.#patterns.set(pattern, branch);
        }
    }
    async resolve(path, context) {
        const url = new URL(path, this.baseURL);
        const [result, branch] = this.#execute(url);
        const iter = branch.values();
        const ctx = {
            ...context,
            branch,
            // eslint-disable-next-line @typescript-eslint/no-use-before-define
            next,
            result,
            router: this,
            url,
        };
        async function next() {
            const { done, value } = iter.next();
            if (done) {
                return undefined;
            }
            if (value.action) {
                return await value.action(ctx);
            }
            return await next();
        }
        try {
            return await next();
        }
        catch (error) {
            if (this.#errorHandler) {
                return await this.#errorHandler(error);
            }
            throw error;
        }
    }
    /**
     * Resolves the provided path based on the established routes and finds the
     * appropriate {@link RouterContext.branch | route branch}.
     *
     * @param url - The URL to be resolved.
     * @returns - A tuple containing the result of the URL pattern matching and
     * the {@link RouterContext.branch | route branch} associated with the URL.
     */
    #execute(url) {
        for (const [pattern, branch] of this.#patterns) {
            const result = pattern.exec(url);
            if (result) {
                return [result, branch];
            }
        }
        throw new NotFoundError(url);
    }
    /**
     * Traverses the routes tree and yields all possible {@link RouterContext.branch | branches}.
     *
     * @param routes - The list of routes to traverse.
     * @param parents - The incomplete {@link RouterContext.branch | branches}.
     */
    *#traverse(routes, parents = []) {
        for (const route of routes) {
            const chain = [...parents, route];
            if (route.children) {
                yield* this.#traverse(route.children, chain);
            }
            else {
                yield chain;
            }
        }
    }
}
