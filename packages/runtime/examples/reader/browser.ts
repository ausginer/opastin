import { hydrate } from '../../src/index.ts';
import {
  createNotes,
  createReader,
  type ReaderProps,
  type Started,
} from '../../tests/support/reader.ts';

const host = document.querySelector('#app')!;
const props = JSON.parse(
  document.querySelector('#props')!.textContent,
) as ReaderProps;
let started!: Started;
const end = hydrate(
  createReader((given) => {
    started = given;
  }).browser,
  props,
  host,
);
const { model, refs } = started;

const onClick = (name: string, run: () => void) => {
  document.querySelector(`[name="${name}"]`)!.addEventListener('click', run);
};

onClick('next', () => {
  const { length } = model.text.peek()!.sentences;
  model.position.value = (model.position.peek() + 1) % length;
});
onClick('reverse', () => {
  const text = model.text.peek()!;
  model.text.value = { ...text, sentences: text.sentences.toReversed() };
});
onClick('translate', () => {
  const text = model.text.peek()!;
  model.text.value = {
    ...text,
    sentences: text.sentences.map((sentence) => ({
      ...sentence,
      translation: sentence.translation ?? 'Thank you',
    })),
  };
});
onClick('notes', () => {
  model.notes.value = createNotes(model.text.peek());
});
onClick('failed', () => {
  model.failed.value = !model.failed.peek();
});
onClick('subtitles', () => {
  model.subtitles.value = !model.subtitles.peek();
});
onClick('end', end);
refs.field.addEventListener('input', () => {
  model.query.value = refs.field.value;
});
document.querySelector('#loading')!.textContent = 'The script has loaded.';
