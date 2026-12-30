/**
 * `.scripts/entry.sh`, driven through the shell wrapper, because the wrapper is
 * the documented interface: the runner line, the argument forwarding and the exit
 * codes are part of what a caller relies on.
 */
import { execFile } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SCRATCH_GIT_ENV } from '../vitest/scratch-git.ts';

type Result = Readonly<{ code: number; out: string; err: string }>;

const REPOSITORY = resolve(import.meta.dirname, '../..');

const SCRATCH_ENV = { ...process.env, ...SCRATCH_GIT_ENV };

/** Copies the wrapper, and the folders that it runs, into a scratch repository. */
const copyScripts = async (root: string): Promise<void> => {
  await Promise.all(
    ['entry.sh', 'records', 'shared'].map(
      async (name) =>
        await cp(
          join(REPOSITORY, '.scripts', name),
          join(root, '.scripts', name),
          { recursive: true },
        ),
    ),
  );
};

const run = async (root: string, args: readonly string[]): Promise<Result> =>
  await new Promise<Result>((done) => {
    execFile(
      join(root, '.scripts/entry.sh'),
      [...args],
      { cwd: root, env: root === REPOSITORY ? process.env : SCRATCH_ENV },
      (error, stdout, stderr) => {
        done({
          code: (error as Readonly<{ code?: number }> | null)?.code ?? 0,
          out: stdout,
          err: stderr,
        });
      },
    );
  });

const read = async (address: string): Promise<Result> =>
  await run(REPOSITORY, [address]);

const heading = (result: Result): string => result.out.split('\n')[0]!;

describe('entry.sh', () => {
  it('should print a titled entry with its title', async () => {
    const result = await read('repo:RD-1');

    expect(result.code).toBe(0);
    expect(heading(result)).toMatch(/^#### RD-1 — ./u);
  });

  it('should refuse an unknown scope', async () => {
    const { code, err } = await read('other:D-1');

    expect(code).toBe(1);
    expect(err).toContain('unknown scope: other');
  });

  it('should refuse an unknown local id', async () => {
    const { code, err } = await read('repo:RD-99999');

    expect(code).toBe(1);
    expect(err).toContain('unknown local id in repo: RD-99999');
  });

  it('should refuse an unqualified id and offer the qualified form', async () => {
    const { code, err } = await read('RD-13');

    expect(code).toBe(1);
    expect(err).toContain('not a qualified address');
    expect(err).toContain('repo:RD-13');
  });

  it('should tell the three refusals apart', async () => {
    const messages = await Promise.all(
      ['other:D-1', 'repo:RD-99999', 'RD-13'].map(
        async (address) => (await read(address)).err.split('\n')[0],
      ),
    );

    expect(new Set(messages).size).toBe(3);
  });
});

/**
 * A copy of the resolver in a repository of its own, so a fixture can hold a
 * duplicate.
 */
describe('entry.sh in a fixture repository', () => {
  let root = '';

  beforeAll(async () => {
    root = await mkdtemp(join(tmpdir(), 'entry-'));
    await mkdir(join(root, '.plan'));
    await copyScripts(root);
    await writeFile(
      join(root, '.plan/00-index.md'),
      '#### RD-1 — First\n\nOne.\n\n#### RD-1 — Second\n\nTwo.\n\n#### RD-2\n\nThree.\n\n##### RD-2 §Clause\n\nFour.\n\n#### RD-23 — Long\n\nFive.\n',
    );
    await new Promise<void>((done, reject) => {
      execFile(
        'git',
        ['init', '-q'],
        { cwd: root, env: SCRATCH_ENV },
        (error: Error | null) => {
          if (error) {
            reject(error);
          } else {
            done();
          }
        },
      );
    });
  });

  afterAll(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('should refuse a local id the record defines twice', async () => {
    const { code, err } = await run(root, ['repo:RD-1']);

    expect(code).toBe(1);
    expect(err).toContain('duplicated local id in repo: RD-1');
  });

  it('should print a titleless entry with the sub-clause that it owns', async () => {
    const { code, out } = await run(root, ['repo:RD-2']);

    expect(code).toBe(0);
    expect(out).toBe('#### RD-2\n\nThree.\n\n##### RD-2 §Clause\n\nFour.\n');
  });

  it('should match the local id exactly rather than by prefix', async () => {
    const { out } = await run(root, ['repo:RD-23']);

    expect(out).toBe('#### RD-23 — Long\n\nFive.\n');
  });
});

const git = async (cwd: string, args: readonly string[]): Promise<void> => {
  await new Promise<void>((done, reject) => {
    execFile(
      'git',
      [...args],
      { cwd, env: SCRATCH_ENV },
      (error: Error | null) => {
        if (error) {
          reject(error);
        } else {
          done();
        }
      },
    );
  });
};

/**
 * A repository holding a copy of the resolver and the given current-state
 * documents of `repo`, relative to the repository's root.
 */
async function createFixture(
  documents: Readonly<Record<string, string>>,
): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), 'entry-duplicates-'));
  const files: Readonly<Record<string, string>> = {
    '.plan/00-index.md': '#### RD-1 — Repository\n',
    ...documents,
  };

  await copyScripts(root);

  await Promise.all(
    Object.entries(files).map(async ([path, source]) => {
      await mkdir(join(root, path, '..'), { recursive: true });
      await writeFile(join(root, path), source);
    }),
  );

  await git(root, ['init', '-q']);

  return root;
}

describe('entry.sh --duplicates', () => {
  const roots: string[] = [];

  const fixture = async (
    documents: Readonly<Record<string, string>>,
  ): Promise<string> => {
    const root = await createFixture(documents);
    roots.push(root);
    return root;
  };

  afterAll(async () => {
    await Promise.all(
      roots.map(
        async (root) => await rm(root, { recursive: true, force: true }),
      ),
    );
  });

  it('should name both lines of a number that two entries take', async () => {
    const root = await fixture({
      '.plan/00-index.md':
        '#### RD-1 — First\n\nOne.\n\n#### RD-2 — Second\n\nTwo.\n\n#### RD-2 — Third\n\nThree.\n',
    });

    const { code, err } = await run(root, ['--duplicates']);

    expect(code).toBe(1);
    expect(err).toContain(
      'repo:RD-2\n  .plan/00-index.md:5\n  .plan/00-index.md:9',
    );
  });

  it('should refuse an id claimed in two documents of one scope', async () => {
    const root = await fixture({
      '.plan/decisions/RD-1.md': '#### RD-1 — Again\n',
    });

    const { code, err } = await run(root, ['--duplicates']);

    expect(code).toBe(1);
    expect(err).toContain(
      'repo:RD-1\n  .plan/00-index.md:1\n  .plan/decisions/RD-1.md:1',
    );
  });

  it('should pass when a sub-clause or a mention repeats an id', async () => {
    const root = await fixture({
      '.plan/00-index.md':
        '#### RD-1 — First\n\n##### RD-1 §Clause\n\n### A section (RD-1)\n',
    });

    const { code, out } = await run(root, ['--duplicates']);

    expect(code).toBe(0);
    expect(out).toBe('no duplicated address in repo\n');
  });

  it('should read the documents at a commit when one is given', async () => {
    const root = await fixture({
      '.plan/00-index.md': '#### RD-1 — First\n\n#### RD-1 — Again\n',
    });
    await git(root, ['add', '.']);
    await git(root, [
      '-c',
      'user.name=fixture',
      '-c',
      'user.email=fixture@example.invalid',
      'commit',
      '-qm',
      'fixture',
    ]);
    await writeFile(join(root, '.plan/00-index.md'), '#### RD-1 — First\n');

    const [atHead, tree] = await Promise.all([
      run(root, ['--duplicates', 'HEAD']),
      run(root, ['--duplicates']),
    ]);

    expect([atHead, tree]).toEqual([
      {
        code: 1,
        out: '',
        err: expect.stringContaining(
          'repo:RD-1\n  .plan/00-index.md:1\n  .plan/00-index.md:3',
        ) as string,
      },
      { code: 0, out: 'no duplicated address in repo\n', err: '' },
    ]);
  });

  it('should refuse a commit the clone does not hold as a failed read', async () => {
    const root = await fixture({});

    const { code, err } = await run(root, ['--duplicates', '0000000']);

    expect(code).toBe(1);
    expect(err).toContain('cannot read 0000000');
    expect(err).not.toContain('duplicated');
  });
});

describe('entry.sh with a decisions directory', () => {
  const roots: string[] = [];

  const fixture = async (
    documents: Readonly<Record<string, string>>,
  ): Promise<string> => {
    const root = await createFixture(documents);
    roots.push(root);
    return root;
  };

  afterAll(async () => {
    await Promise.all(
      roots.map(
        async (root) => await rm(root, { recursive: true, force: true }),
      ),
    );
  });

  it('should resolve an entry of a decisions file', async () => {
    const root = await fixture({
      '.plan/00-index.md': '# Index\n',
      '.plan/decisions/RD-1.md': '#### RD-1 — Repository\n\nOne.\n',
    });

    const { code, out } = await run(root, ['repo:RD-1']);

    expect([code, out]).toEqual([0, '#### RD-1 — Repository\n\nOne.\n']);
  });

  it('should refuse an id claimed in an index and in a decisions file', async () => {
    const root = await fixture({
      '.plan/decisions/RD-1.md': '#### RD-1 — Repository\n',
    });

    const [lookup, duplicates] = await Promise.all([
      run(root, ['repo:RD-1']),
      run(root, ['--duplicates']),
    ]);

    expect([lookup.code, duplicates.code]).toEqual([1, 1]);
    expect(lookup.err).toContain('duplicated local id in repo: RD-1');
    expect(duplicates.err).toContain(
      'repo:RD-1\n  .plan/00-index.md:1\n  .plan/decisions/RD-1.md:1',
    );
  });

  it('should read the index alone at a commit without the directory', async () => {
    const root = await fixture({});
    await git(root, ['add', '.']);
    await git(root, [
      '-c',
      'user.name=fixture',
      '-c',
      'user.email=fixture@example.invalid',
      'commit',
      '-qm',
      'fixture',
    ]);
    await mkdir(join(root, '.plan/decisions'));
    await writeFile(
      join(root, '.plan/decisions/RD-1.md'),
      '#### RD-1 — Repository\n',
    );

    const [atHead, tree] = await Promise.all([
      run(root, ['--duplicates', 'HEAD']),
      run(root, ['--duplicates']),
    ]);

    expect([atHead.code, atHead.out, tree.code]).toEqual([
      0,
      'no duplicated address in repo\n',
      1,
    ]);
    expect(tree.err).toContain(
      'repo:RD-1\n  .plan/00-index.md:1\n  .plan/decisions/RD-1.md:1',
    );
  });

  it('should refuse a decision heading in an index once a decisions file exists', async () => {
    const root = await fixture({
      '.plan/00-index.md': '#### RF-1 — Finding\n\n#### RD-2 — Second\n',
      '.plan/decisions/RD-1.md': '#### RD-1 — Repository\n',
    });
    await git(root, ['add', '.']);
    await git(root, [
      '-c',
      'user.name=fixture',
      '-c',
      'user.email=fixture@example.invalid',
      'commit',
      '-qm',
      'fixture',
    ]);

    const results = await Promise.all([
      run(root, ['--duplicates']),
      run(root, ['--duplicates', 'HEAD']),
    ]);

    expect(results).toEqual(
      Array(2).fill({
        code: 1,
        out: '',
        err: 'decisions outside .plan/decisions/: a decision is a file of its own there\nrepo:RD-2\n  .plan/00-index.md:3\n',
      }),
    );
  });

  it('should read the index alone in a working tree without the directory', async () => {
    const root = await fixture({});

    const [lookup, duplicates] = await Promise.all([
      run(root, ['repo:RD-1']),
      run(root, ['--duplicates']),
    ]);

    expect([lookup, duplicates]).toEqual([
      { code: 0, out: '#### RD-1 — Repository\n\n\n', err: '' },
      { code: 0, out: 'no duplicated address in repo\n', err: '' },
    ]);
  });
});
