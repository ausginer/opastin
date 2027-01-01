/* eslint-disable import-x/no-relative-packages */
import type { UserConfigFnObject } from 'vite';
import { defineConfig } from 'vitest/config';
import { createPackageTestConfig } from '../../.scripts/vitest/vitest-config.ts';

const config: UserConfigFnObject = defineConfig(() =>
  createPackageTestConfig(new URL('./', import.meta.url)),
);

export default config;
