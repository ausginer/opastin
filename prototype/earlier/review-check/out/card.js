import { jsx as _jsx, jsxs as _jsxs } from "ui/jsx-runtime";
import { For } from 'ui';
export const Card = ({ ref: { image, title, currencies } }) => (_jsxs("article", { children: [_jsx("img", { ref: image, alt: "", width: "160" }), _jsx("h2", { ref: title }), _jsx("ul", { children: _jsx(For, { ref: currencies, children: ({ money }) => _jsx("li", { ref: money }) }) })] }));
export const useCard = ({ image, title, currencies }, country) => {
    image.attr('src', () => country.value.image);
    title.text(() => country.value.name);
    currencies.each(() => country.value.currencies, ({ code }) => code, ({ money }, { value }) => {
        money.text(() => `${value.name} (${value.symbol})`);
    });
};
