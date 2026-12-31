import { jsx as _jsx, jsxs as _jsxs } from "ui/jsx-runtime";
import { signal } from '@preact/signals-core';
import { For } from 'ui';
export const Page = ({ ref: { query, match } }) => (_jsxs("main", { children: [_jsx("h1", { children: "Countries" }), _jsx("input", { ref: query }), _jsx(For, { ref: match, children: ({ link }) => _jsx("p", { children: _jsx("a", { ref: link }) }) })] }));
export const usePage = ({ query, match }, { countries }, params) => {
    const text = signal(params.query ?? '');
    query.prop('value', () => text.value);
    query.on('input', ({ currentTarget }) => { text.value = currentTarget.value; });
    match.each(() => (text.value ? countries.filter(({ name }) => name.toLowerCase().includes(text.value.toLowerCase())) : countries), ({ code }) => code, ({ link }, item) => {
        link.text(() => item.value.name);
        link.attr('href', () => `/country/${item.value.code}`);
    });
};
