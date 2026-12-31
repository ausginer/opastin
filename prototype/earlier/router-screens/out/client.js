// @ts-nocheck
import { attach } from '../ui/client.js';
import { Router } from './router/Router.js';
import { routes } from './routes.js';
const get = async (url, signal) => { const r = await fetch(url, { signal }); return r.text(); };
export async function start(data) {
    const router = new Router(routes(async (screen, params) => ({ screen, params, ...(await import(`/screens/${screen}.client.js`)) })), { baseURL: location.origin });
    let main = document.querySelector('main');
    const first = await router.resolve(location.href);
    let leave = attach(main, first.usePage, data, first.params); // the server's HTML stays
    navigation.addEventListener('navigate', (event) => {
        if (!event.canIntercept || event.hashChange || event.downloadRequest !== null)
            return;
        event.intercept({
            async handler() {
                const { screen, params, usePage } = await router.resolve(event.destination.url);
                const html = await get(`/screens/${screen}.html`, event.signal);
                event.signal.throwIfAborted();
                const template = document.createElement('template');
                template.innerHTML = html;
                const next = document.importNode(template.content, true).firstElementChild;
                leave();
                main.replaceWith(next);
                main = next;
                leave = attach(next, usePage, data, params);
            },
        });
    });
}
