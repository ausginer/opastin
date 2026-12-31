import { context } from '../rt.js';
const ru: Record<string, string> = { Country: 'Страна', found: 'найдено', 'Your trip': 'Ваша поездка' };
export const en = (s: string) => s;
export const toRussian = (s: string) => ru[s] ?? s;
export const Translate = context(en);
