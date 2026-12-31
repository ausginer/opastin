import { jsx as _jsx, jsxs as _jsxs } from "ui/jsx-runtime";
import { For } from 'ui';
export const Page = ({ ref: { title, currency } }) => (_jsxs("main", { children: [_jsx("a", { href: "/", children: "All countries" }), _jsx("h1", { ref: title }), _jsx("ul", { children: _jsx(For, { ref: currency, children: ({ money }) => _jsx("li", { ref: money }) }) })] }));
export const usePage = ({ title, currency }, { countries }, { code }) => {
    const country = countries.find((c) => c.code === code);
    title.text(() => `${country.flag} ${country.name}`);
    currency.each(() => country.currencies, (c) => c.code, ({ money }, item) => {
        money.text(() => item.value.name);
    });
};
