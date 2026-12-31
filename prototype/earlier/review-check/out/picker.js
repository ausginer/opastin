import { signal } from '@preact/signals-core';
export function search(countries, query) {
    const text = query.trim().toLowerCase();
    return text ? countries.filter(({ name }) => name.toLowerCase().includes(text)).slice(0, 8) : [];
}
export class Picker {
    query = signal('');
    open = signal(false);
    active = signal(0);
    selected;
    constructor(initialCode) {
        this.selected = signal(initialCode);
    }
    type(text) {
        this.query.value = text;
        this.active.value = 0;
        this.open.value = true;
    }
    move(step, count) {
        if (count)
            this.active.value = (this.active.value + step + count) % count;
    }
    pick({ code, name }) {
        this.selected.value = code;
        this.query.value = name;
        this.open.value = false;
    }
    close() {
        this.open.value = false;
    }
}
