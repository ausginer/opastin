import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { playwright } from '@vitest/browser-playwright';
import type { UserConfig } from 'vite';
import {
  mergeConfig,
  type TestProjectInlineConfiguration,
} from 'vitest/config';
import { SCRIPT_TEST_LIMIT } from './script-test-limit.ts';
import { oneShotTestExecution } from './vitest-one-shot.ts';

const isCI = process.env['CI'] === 'true';
const isDebug = process.env['DEBUG'] === '1';

// Pages per browser project. The CPU-derived default oversubscribes: on a
// Chromium-dominated package an explicit bound is both faster and lighter.
// Two, rather than four, because the editor cannot separate processes and the
// root configuration is what it loads.
const BROWSER_WORKERS = 2;

// Files at once across the whole non-browser group, which shares one
// `groupOrder` and therefore one resolved bound. Half the cores
// rather than Vitest's `cores - 1`, because several files in this group spawn
// processes of their own, such as `git`, and use more than the one core that
// the worker holding them is counted as.
const NON_BROWSER_WORKERS = Math.max(Math.floor(availableParallelism() / 2), 1);

/**
 * `--maxWorkers` from the command line, because a root-level `maxWorkers` and
 * the CLI flag both fail to reach a browser project: only the project level
 * reaches `getThreadsCount`. Applied to every project, so that projects sharing
 * a group keep the equal resolved value `groupSpecs` requires.
 *
 * `VITEST_MAX_WORKERS` needs nothing here — Vitest applies it inside each
 * project's own `resolveConfig`, after every other resolution. It is a bare
 * `parseInt` there, so `50%` means fifty workers rather than half of them.
 *
 * `strict: false` because Vitest passes many flags this does not declare.
 */
function resolveRequestedWorkers(): number | string | undefined {
  const { values } = parseArgs({
    args: process.argv.slice(2),
    options: { maxWorkers: { type: 'string' } },
    allowPositionals: true,
    strict: false,
  });
  const requested = values.maxWorkers;

  if (requested == null) {
    return undefined;
  }

  if (typeof requested !== 'string' || !/^\d+%?$/u.test(requested)) {
    throw new Error(
      `--maxWorkers must be a positive integer or a percentage, got ${String(requested)}`,
    );
  }

  if (requested.endsWith('%')) {
    return requested;
  }

  const count = Number(requested);

  if (count < 1) {
    throw new Error(`--maxWorkers must be at least 1, got ${requested}`);
  }

  return count;
}

const requestedWorkers = resolveRequestedWorkers();

function isBrowserProjectConfig(project: UserConfig): boolean {
  return project.test?.browser?.enabled === true;
}

/**
 * Serializes the browser projects, one per group, **from 1**.
 *
 * Group 0 is Vitest's default sentinel: a project carrying it alongside
 * `isolate` and a single worker is diverted into a trailing catch-all group
 * appended after every other, which destroys the ordering it appears to
 * express. Holes in the numbering are skipped, so contiguity buys nothing.
 *
 * Every non-browser project shares the highest group. They hold no provider,
 * and their being last is what releases the final browser project: a boundary
 * is another group starting, so a project in the final group is never released
 * by one.
 *
 * Every project also sets `extends: false`. This is the one funnel every config
 * passes through, and each project already holds its whole configuration. Since
 * Vitest 5 an inline project otherwise re-evaluates the file that declares it,
 * and each copy brings its own one-shot reporter.
 */
function assignGroupOrder(
  projects: readonly UserConfig[],
): TestProjectInlineConfiguration[] {
  const shared = projects.filter(isBrowserProjectConfig).length + 1;
  let browser = 0;

  return projects.map((project) => {
    let groupOrder = shared;

    if (isBrowserProjectConfig(project)) {
      browser += 1;
      groupOrder = browser;
    }

    return mergeConfig(project, {
      extends: false,
      test: { sequence: { groupOrder } },
    } satisfies TestProjectInlineConfiguration);
  });
}

type Engine = 'chromium' | 'firefox' | 'webkit';

const ENGINES: readonly Engine[] = ['chromium', 'firefox', 'webkit'];

function isEngine(name: string): name is Engine {
  return (ENGINES as readonly string[]).includes(name);
}

/**
 * `OP_TEST_ENGINES`, a comma-separated list of engines, `chromium` by default.
 * Each browser project is declared once per listed engine.
 */
function resolveEngines(): readonly Engine[] {
  const names = (process.env['OP_TEST_ENGINES'] ?? 'chromium')
    .split(',')
    .map((name) => name.trim())
    .filter((name) => name !== '');

  if (names.length === 0) {
    throw new Error('OP_TEST_ENGINES lists no engine');
  }

  return names.map((name) => {
    if (!isEngine(name)) {
      throw new Error(
        `OP_TEST_ENGINES lists an unknown engine: ${name}. Known engines: ${ENGINES.join(', ')}`,
      );
    }

    return name;
  });
}

const engines = resolveEngines();

// Vitest project names must be unique. In per-package mode `scope` is undefined
// and the bare base name, such as 'browser', is fine. In the combined workspace
// run every package contributes projects, so each name is suffixed with the
// package's directory, such as 'browser/parts'.
function scopedName(base: string, scope?: string): string {
  return scope ? `${base}/${scope}` : base;
}

/**
 * Each engine's provider, which starts the build that the exact `playwright`
 * dependency pins. Chromium is Playwright's full build, in Chrome's new headless
 * mode, which the `chromium` channel selects: the `chromium-headless-shell`
 * build that Playwright starts otherwise is a separate implementation.
 */
function createEngineProvider(engine: Engine): ReturnType<typeof playwright> {
  const contextOptions = { deviceScaleFactor: 1 };

  if (engine === 'chromium') {
    return playwright({
      contextOptions,
      launchOptions: {
        channel: 'chromium',
        args: isDebug
          ? [
              '--remote-debugging-port=9222',
              '--remote-allow-origins=*',
              '--no-sandbox',
            ]
          : [],
      },
    });
  }

  if (engine === 'firefox') {
    return playwright({
      contextOptions,
      launchOptions: {
        // Vitest turns this preference on, and its page adds an import map each
        // time it opens. Firefox before 162 then resets its preloaded modules,
        // and an assertion crashes the page when one of them is already linked,
        // which depends on the order in which the modules arrive. With the
        // preference off, Vitest mocks modules through Playwright's request
        // interception. Remove the setting when Playwright's Firefox is 162 or
        // later.
        firefoxUserPrefs: { 'dom.multiple_import_maps.enabled': false },
      },
    });
  }

  return playwright({ contextOptions });
}

/**
 * Hides Vite's error overlay in the orchestrator's page. A module that fails to
 * transform fails the files that import it, and Vite's client then draws the
 * overlay in every page that it runs in, the orchestrator's and each tester
 * frame. Vitest sets `server.hmr` to `false`, so the overlay can't be turned off
 * by configuration, and over a frame it intercepts the pointer, so each later
 * row that acts with the pointer waits for its test timeout and fails. The
 * tester frames hide it in `no-error-overlay.browser.ts`.
 */
const HIDE_ERROR_OVERLAY = `document.head.append(Object.assign(document.createElement('style'), { textContent: 'vite-error-overlay { display: none !important; }' }));`;

function createBrowserTestConfig(engine: Engine): UserConfig {
  const isParallel = engine !== 'firefox';

  return {
    test: {
      // A page in the background gets no input in Firefox, so it runs serially.
      fileParallelism: isParallel && !isDebug,
      maxWorkers: isParallel ? (requestedWorkers ?? BROWSER_WORKERS) : 1,
      browser: {
        enabled: true,
        headless: true,
        screenshotFailures: false,
        orchestratorScripts: [{ content: HIDE_ERROR_OVERLAY }],
        provider: createEngineProvider(engine),
        // Pin the viewport and the device scale, so that layout is the same on
        // every machine and in CI. The pin is also why the browser UI stays off
        // under `DEBUG`: the UI nulls the viewport, and Playwright rejects a
        // device scale against a null one, so the debug run would execute
        // nothing. Debugging attaches to the CDP port that Chromium's launch
        // arguments open.
        instances: [
          { browser: engine, viewport: { width: 1280, height: 720 } },
        ],
      },
      setupFiles: [
        fileURLToPath(new URL('no-error-overlay.browser.ts', import.meta.url)),
      ],
    },
  } satisfies UserConfig;
}

function createTestBaseConfig(root: URL): UserConfig {
  return {
    root: fileURLToPath(root),
    // Every project derives from here, which is what puts the one-shot contract
    // into the node projects: they carry no other plugins, and
    // `configureVitest` hooks are gathered per project.
    plugins: [oneShotTestExecution()],
    test: {
      maxWorkers: requestedWorkers ?? NON_BROWSER_WORKERS,
      coverage: {
        enabled: false,
        provider: 'v8',
        // The packages' source: `packages/*/src` from the root, `src` from a
        // package. Not tests, tooling, build output or dependencies.
        include: ['packages/*/src/**', 'src/**'],
        reportsDirectory: '.coverage',
        reportOnFailure: true,
        clean: true,
        reporter: isCI ? ['lcov'] : ['html'],
      },
      includeTaskLocation: !isCI,
    },
  } satisfies UserConfig;
}

/**
 * One browser project in one engine. A Chromium project keeps its name, and
 * another engine's project is named `<name>/<engine>`.
 */
function createBrowserTestProject(
  root: URL,
  name: string,
  engine: Engine,
): UserConfig {
  return mergeConfig(
    mergeConfig(createTestBaseConfig(root), createBrowserTestConfig(engine)),
    {
      test: {
        name: engine === 'chromium' ? name : `${name}/${engine}`,
        include: ['tests/**/*.browser.test.ts'],
        snapshotFormat: { indent: 2 },
        snapshotSerializers: [
          fileURLToPath(new URL('dom-snapshot-serializer.ts', import.meta.url)),
        ],
      },
    } satisfies UserConfig,
  );
}

function createNodeTestProject(
  root: URL,
  name: string,
  include: readonly string[],
): UserConfig {
  return mergeConfig(createTestBaseConfig(root), {
    test: { name, include: [...include] },
  } satisfies UserConfig);
}

/** A package's projects: `browser` once per listed engine, and `node`. */
function createPackageTestProjects(root: URL, scope?: string): UserConfig[] {
  return [
    ...engines.map((engine) =>
      createBrowserTestProject(root, scopedName('browser', scope), engine),
    ),
    createNodeTestProject(root, scopedName('node', scope), [
      'tests/**/*.node.test.ts',
    ]),
  ];
}

/** The configuration of one package's own run. */
export function createPackageTestConfig(root: URL): UserConfig {
  return mergeConfig(createTestBaseConfig(root), {
    test: { projects: assignGroupOrder(createPackageTestProjects(root)) },
  });
}

/**
 * The configuration of the root's run: every package's projects, and `repo`, the
 * repository's own tooling.
 *
 * @param packages - The names of the packages' directories.
 */
export function createWorkspaceTestConfig(
  root: URL,
  packages: readonly string[],
): UserConfig {
  return mergeConfig(createTestBaseConfig(root), {
    test: {
      projects: assignGroupOrder([
        ...packages.flatMap((name) =>
          createPackageTestProjects(new URL(`packages/${name}/`, root), name),
        ),
        mergeConfig(
          createNodeTestProject(root, 'repo', ['.scripts/**/*.node.test.ts']),
          {
            test: {
              testTimeout: SCRIPT_TEST_LIMIT,
              hookTimeout: SCRIPT_TEST_LIMIT,
            },
          } satisfies UserConfig,
        ),
      ]),
    },
  });
}
