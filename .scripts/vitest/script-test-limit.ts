/**
 * How long a test of the repository's scripts and each of its hooks may take, in
 * milliseconds. Such a test starts processes, and a loaded machine slows each of
 * them down many times over. So the limit is far above what a test needs, and
 * only a process that never ends reaches it.
 */
export const SCRIPT_TEST_LIMIT = 120_000;
