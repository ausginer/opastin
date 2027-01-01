// What does a value that the types don't allow become on the server? node .plan/checks/parts-11/values.ts
import { renderToString } from '../../../packages/parts/src/index.ts';
const COMMENT = { chunks: ['<p>', '</p>'], holes: [{ kind: 'content' }] } as const;
const body: any = JSON.parse('{"body":{"template":{"chunks":["<img src=x onerror=alert(1)>"],"holes":[]},"values":[]}}').body;
console.log('a place that gets an object from JSON:', renderToString({ template: COMMENT, values: [body] }));
console.log('a place that gets an array from JSON: ', renderToString({ template: COMMENT, values: [[body]] }));
const ITEM = { chunks: ['<i', '></i>'], holes: [{ kind: 'attribute', name: 'class' }] } as const;
console.log('a class attribute that gets tokens:   ', renderToString({ template: ITEM, values: [['a', 'b']] }));
