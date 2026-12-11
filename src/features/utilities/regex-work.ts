import { runDeveloper } from '@/features/developer/engine';

import { matchRegex, replaceRegex } from './regex';

/**
 * The work that runs a user's pattern in the Regex tester tasks (test, split, extract). Plain
 * functions by name, so the API runs them under Node's vm timeout and the AI workspace in a worker
 * it stops after the same limit (ai/tool-commands/regex.worker.ts); nothing else differs.
 */
export const REGEX_WORK = { match: matchRegex, replace: replaceRegex, developer: runDeveloper };
export type RegexWork = typeof REGEX_WORK;
export type RegexWorkName = keyof RegexWork;
