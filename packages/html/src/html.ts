const $templateResult: unique symbol = Symbol('TemplateResult');

export type TemplateResult = Readonly<{
  brand: typeof $templateResult;
  strings: TemplateStringsArray;
  values: readonly unknown[];
}>;

export function isTemplateResult(value: unknown): value is TemplateResult {
  return (
    !!value &&
    typeof value === 'object' &&
    (value as TemplateResult).brand === $templateResult
  );
}

export function html(
  strings: TemplateStringsArray,
  ...values: readonly unknown[]
): TemplateResult {
  return {
    brand: $templateResult,
    strings,
    values,
  };
}
