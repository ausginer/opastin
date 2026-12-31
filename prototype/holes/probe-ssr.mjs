import { readFileSync } from 'node:fs';
import { renderToString, setMarkers } from './rt.js';
setMarkers(false);
const CountrySearch = await import('./country/nested/CountrySearch.js');
const countries = JSON.parse(readFileSync('../countries-data/slim.json', 'utf8')).map((c) => ({ code: c.alpha2Code, name: c.name, currencies: (c.currencies ?? []).map((x) => x.code ?? x) }));
const html = renderToString(CountrySearch, { countries, query: 'finl', trip: ['FI'] });
console.log(html);
console.log('comments:', (html.match(/<!--/g) ?? []).length);
