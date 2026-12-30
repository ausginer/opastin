import type { UserConfigFnObject } from 'vite';
import { defineConfig } from 'vitest/config';
import { createWorkspaceTestConfig } from './.scripts/vitest/vitest-config.ts';

const config: UserConfigFnObject = defineConfig(() =>
  createWorkspaceTestConfig(new URL('./', import.meta.url), [
    'dom-parts',
    'html',
  ]),
);

export default config;
