import { jsx as _jsx, jsxs as _jsxs } from "ui/jsx-runtime";
import { Field, useField } from './field.js';
import { Panel } from './panel.js';
import { Picker } from './picker.js';
export const Page = ({ ref: { from, to, swap } }) => (_jsx("main", { children: _jsxs(Panel, { title: "Your trip", children: [_jsx(Field, { ref: from, label: "From" }), _jsx("button", { ref: swap, type: "button", children: "Swap" }), _jsx(Field, { ref: to, label: "To" })] }) }));
export const usePage = ({ from, to, swap }, { countries, fromCode, toCode }) => {
    const origin = new Picker(fromCode);
    const destination = new Picker(toCode);
    useField(from, { countries }, origin);
    useField(to, { countries }, destination);
    swap.on('click', () => {
        [origin.selected.value, destination.selected.value] = [destination.selected.value, origin.selected.value];
    });
};
