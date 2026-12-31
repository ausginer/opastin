import { jsx as _jsx, jsxs as _jsxs } from "ui/jsx-runtime";
import { computed } from '@preact/signals-core';
import { For } from 'ui';
import { Card, useCard } from './card.js';
import { Picker, search } from './picker.js';
export const Field = ({ ref: { query, options, match, card }, label }) => (_jsxs("section", { children: [_jsx("label", { for: query, children: label }), _jsx("input", { ref: query, role: "combobox", autocomplete: "off", "aria-controls": options }), _jsx("ul", { ref: options, role: "listbox", children: _jsx(For, { ref: match, children: ({ option, flag, name }) => _jsxs("li", { ref: option, role: "option", children: [_jsx("span", { ref: flag }), " ", _jsx("span", { ref: name })] }) }) }), _jsx(For, { ref: card, children: (ref) => _jsx(Card, { ref: ref }) })] }));
export const useField = ({ query, match, card }, { countries }, model = new Picker()) => {
    const matches = computed(() => (model.open.value ? search(countries, model.query.value) : []));
    query.prop('value', () => model.query.value);
    query.attr('aria-expanded', () => String(matches.value.length > 0));
    query.on('input', ({ currentTarget }) => model.type(currentTarget.value));
    query.on('keydown', ({ key }) => {
        const { value: list } = matches;
        const active = list[model.active.value];
        if (key === 'ArrowDown')
            model.move(1, list.length);
        else if (key === 'ArrowUp')
            model.move(-1, list.length);
        else if (key === 'Escape')
            model.close();
        else if (key === 'Enter' && active)
            model.pick(active);
    });
    match.each(() => matches.value, ({ code }) => code, ({ option, flag, name }, item, index) => {
        flag.text(() => item.value.flag);
        name.text(() => item.value.name);
        option.attr('aria-selected', () => String(index.value === model.active.value));
        option.on('click', () => model.pick(item.value));
    });
    card.when(() => countries.find(({ code }) => code === model.selected.value), useCard);
};
