/// <reference types="vitest/node" />
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { defineConfig, type ViteUserConfig } from 'vitest/config';
import type { BrowserProviderOptions } from 'vitest/node';

export const isCI = process.env.CI === 'true';

const root = new URL('./', import.meta.url);

const {
  values: { inspect },
} = parseArgs({
  options: {
    inspect: {
      type: 'boolean',
    },
  },
  strict: false,
});

function getBrowserProviderOptions(): BrowserProviderOptions {
  const { PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD, CHROME_BIN } = process.env;

  if (PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD === '1') {
    if (typeof CHROME_BIN === 'string') {
      return {
        launch: {
          args: ['--remote-debugging-port=9229'],
          executablePath: CHROME_BIN,
        },
      };
    }

    throw new Error(
      'You have to set CHROME_BIN along with PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD to make tests working,' +
        'or disable PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD to use browser provided by Playwright',
    );
  }

  return {};
}

export default defineConfig({
  build: {
    target: 'esnext',
  },
  cacheDir: '.vite',
  esbuild: {
    supported: {
      decorators: false,
      'top-level-await': true,
    },
  },
  server: {
    warmup: {
      clientFiles: ['src/**/*', 'test/**/*'],
    },
  },
  test: {
    snapshotFormat: {
      indent: 2,
    },
    snapshotSerializers: [
      fileURLToPath(new URL('./.scripts/DOMSnapshotSerializer.ts', root)),
    ],
    includeSource: ['src/**/*.spec.{js,ts}'],
    coverage: {
      enabled: false,
      all: true,
      provider: 'v8',
      reportsDirectory: '.coverage',
      clean: true,
      reporter: isCI ? ['lcov'] : ['html'],
    },
    includeTaskLocation: !isCI,
    browser: {
      api: {
        port: 9876,
      },
      ui: !isCI,
      screenshotFailures: isCI,
      provider: 'playwright',
      enabled: true,
      headless: !inspect,
      instances: [
        {
          browser: 'chromium',
          ...getBrowserProviderOptions(),
          context: {
            colorScheme: 'dark',
          },
        },
      ],
    },
  },
}) satisfies ViteUserConfig;
