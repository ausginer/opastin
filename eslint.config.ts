import { defineConfig, type Config } from 'eslint/config';
import oxlint from 'eslint-plugin-oxlint';
import base from './eslint.base.config.ts';

const config: readonly Config[] = defineConfig(
  ...base,
  ...oxlint.buildFromOxlintConfigFile('./.oxlintrc.json'),
  {
    // disable rules duplicated in Oxlint but not handled by
    // `buildFromOxlintConfigFile`.
    rules: {
      '@typescript-eslint/no-unsafe-type-assertion': 'off',
      'import-x/no-mutable-exports': 'off',
      '@typescript-eslint/promise-function-async': 'off',
      '@typescript-eslint/consistent-type-assertions': 'off',
      '@typescript-eslint/max-params': 'off',
      '@typescript-eslint/no-unnecessary-type-parameters': 'off',
      // The type-aware form of `typescript/no-empty-object-type`: it reports a
      // type that resolves to `{}` rather than one written as `{}`.
      // `.oxlintrc.json` sets both to `allow`, and `buildFromOxlintConfigFile`
      // turns an ESLint rule off only for an oxlint rule that is on, so the
      // allow doesn't reach ESLint.
      '@typescript-eslint/no-generated-empty-object-type': 'off',
      // oxlint runs `typescript/unbound-method`, the one form of the check.
      '@typescript-eslint/unbound-method': 'off',
      // `eslint-config-vaadin` refuses `for…in`, labels and `with` through this
      // rule. The repository allows `for…in`, and oxlint's
      // `no-labels` and `no-with` refuse the other two.
      'no-restricted-syntax': 'off',
    },
  },
);

export default config;
