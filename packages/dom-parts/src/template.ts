import type { Part } from './parts.js';

interface HTMLTemplateElementWithParts extends HTMLTemplateElement {
  parts: readonly Part[];
}

function createTemplateElement(): HTMLTemplateElementWithParts {
  const template = document.createElement(
    'template',
  ) as HTMLTemplateElementWithParts;
  template.innerHTML = String.raw(strings, ...values);
  template.parts = [];
  return template;
}
