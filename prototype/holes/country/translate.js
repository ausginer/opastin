import { context } from '../rt.js';
const ru = { Country: 'Страна', found: 'найдено', 'Your trip': 'Ваша поездка', Results: 'Результаты', 'Nothing found': 'Ничего не найдено', 'No trip yet': 'Поездка пока пуста' };
export const en = (s) => s;
export const toRussian = (s) => ru[s] ?? s;
export const Translate = context(en);
