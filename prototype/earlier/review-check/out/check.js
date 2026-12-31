import { jsx as _jsx, jsxs as _jsxs } from "ui/jsx-runtime";
import { signal } from '@preact/signals-core';
import { For } from 'ui';
export { useCard, Card } from './card.js';
export { signal };
export const Rows = ({ ref: { rows } }) => _jsx("main", { children: _jsx(For, { ref: rows, children: ({ field, box }) => _jsxs("p", { children: [_jsx("input", { ref: field }), _jsx("input", { ref: box, type: "checkbox" })] }) }) });
export const log = [];
export const useRows = ({ rows }, items) => {
    rows.each(() => items.value, (k) => k, ({ field, box }, item) => {
        box.prop('checked', () => false);
        field.on('input', ({ currentTarget }) => { log.push(item.value + ' got ' + currentTarget.value); });
    });
};
export const useBroken = (refs, ticks) => {
    refs.a.text(() => { log.push('effect ' + ticks.value); return 'x'; });
    refs.a.on('click', () => log.push('click'));
    refs.typo.text(() => 'y');
};
