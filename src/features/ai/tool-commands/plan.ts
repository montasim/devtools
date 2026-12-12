/**
 * A text request for the tool tasks: its three closest tasks with the settings read from it, and
 * running the chosen one through its REST endpoint on this device. The routing is the measured
 * "described, narrowed by input" setup (docs/tool-routing-bench.md), plus a bonus for tasks made
 * for the pasted kind and the settings re-rank images and PDFs use: right first 79.8%, among three
 * 93.0% (tool bench, kind bonus).
 */
import type { Action } from '@/features/ai/file-commands/actions';
import type { TaskId } from '@/features/json/tasks/registry';
import type { ResultView } from '@/features/json/tasks/run-task';
import { decide, type Cutoffs } from '@/features/ai/answers';
import {
    answerFields,
    combine,
    labelOf,
    type Step,
    traceScores,
    withLearntRanking,
    withoutExamples,
} from '@/features/ai/file-commands/plan';
import { exampleScores } from '@/features/ai/request-examples';
import { rerank, type Args } from '@/features/ai/file-commands/settings';
import { rankByMeaning } from '@/features/ai/semantic-search';
import { runEndpoint } from '@/features/api/endpoint';
import {
    REGEX_TIMEOUT_MESSAGE,
    REGEX_TIMEOUT_MS,
    type RegexRunner,
    setRegexRunner,
} from '@/features/utilities/regex';
import { markdownPage } from '@/features/json/engine';
import { makePlainPdf, supportsPlainPdf } from '@/features/pdf/plain-text-pdf';

import { detect } from './detect';
import { humanize, missingRequired, toOptions } from './params';
import { loadToolActions, toolPool } from './tool-actions';

const OPTIONS = 3;
const CANDIDATES = 8;
/**
 * Added to tasks made for the pasted kind (CSV to JSON for CSV), over those taking any text:
 * pasted data 80.8% → 84.5% first, nothing else changed (tool bench, kind bonus).
 */
const KIND_BONUS = 0.06;
/**
 * The best score a request needs for its top task to be proposed; below it the three closest are
 * shown to pick from. 0.35 proposed 47.2% of the out-of-scope requests; 0.45 proposes 8.3%, and
 * 67.2% of the rest right first instead of 75.0% (docs/ai-workspace-e2e.md).
 */
const FITS = 0.45;
/**
 * The answer kinds' cut-offs for text tools, with the example requests: chosen on the even half
 * of the benches, checked on the odd half (docs/ai-request-understanding-plan.md, stage 1). Without
 * the examples (their first minute or two) the scores are the descriptions' and FITS applies.
 */
export const TOOL_CUTOFFS: Cutoffs = {
    fits: 0.6,
    gap: 0,
    low: 0.4,
    pageGap: 0.05,
    noneGap: 0.05,
    none: 0.6,
};

export interface ToolRequest {
    /** What MiniLM ranks: the request words, or the whole message when the split is a guess. */
    text: string;
    inputs: readonly string[];
    /** The input came from an earlier result, not this message. */
    inherited?: boolean;
    /** The input was guessed from the end of the words: every kind of task stays. */
    guessed?: boolean;
}

/** The request's closest tool tasks; null while the search model isn't ready. */
export async function planToolRequest(request: ToolRequest): Promise<Step | null> {
    const actions = await loadToolActions();
    const pool = toolPool(actions, request.inputs, {
        inherited: request.inherited,
        anyKind: request.guessed,
    });
    if (!pool.length) return null;
    const byName = new Map(pool.map((a) => [a.name, a]));
    const detected = request.inputs[0] ? detect(request.inputs[0].trim()) : null;
    const kind = detected && detected !== 'text' ? detected : null;
    const hits = await rankByMeaning(
        request.text,
        pool.map((a) => ({ id: a.name, text: a.description })),
    );
    const examples = await exampleScores(request.text);
    const {
        ranked: all,
        evidence,
        learntTop,
    } = await withLearntRanking(
        request.text,
        combine(hits, examples, (id) =>
            kind && byName.get(id)!.tool!.kinds.has(kind) ? KIND_BONUS : 0,
        ),
    );
    const ranked = all.slice(0, CANDIDATES);
    if (!ranked.length) return null;
    const cutoffs = examples ? TOOL_CUTOFFS : withoutExamples(FITS);
    const answer = decide(evidence, cutoffs);
    const name = (id: string) => labelOf({ action: byName.get(id)!, settings: {} });
    return {
        text: request.text,
        // Settings come from the words, not the input inside them (a cron's "0" isn't a count)
        options: rerank(
            request.inputs[0] && request.text.includes(request.inputs[0])
                ? request.text.replace(request.inputs[0], ' ')
                : request.text,
            ranked.map((hit) => ({ action: byName.get(hit.id)!, score: hit.score })),
        )
            .slice(0, OPTIONS)
            .map(({ action, settings }) => ({ action, settings })),
        fits: answer === 'match',
        answer,
        evidence,
        trace: {
            pool: pool.length,
            scores: traceScores(ranked, name),
            learnt: learntTop && name(learntTop),
            cutoffs,
        },
        ...answerFields(answer, examples),
    };
}

export interface ToolOutput {
    summary: string;
    /** The result as a file (the next request can work on it), unless it is secret. */
    files: File[];
    text?: string;
    /** The code language of text, for highlighting and the file name. */
    language?: string;
    /** It holds a secret: shown once, never saved. */
    secret?: boolean;
    /** The tool page's own view of the result, shown the same way in the chat. */
    view?: ResultView;
    /** The task and its structured result, for the task's own chat view (chat-views/). */
    task?: TaskId;
    data?: unknown;
    /** A page to print as PDF (Markdown and Text to PDF, as their pages print it). */
    print?: string;
}

/** Label: value lines for a result that has no text of its own (calculators, analyses). */
function rowsOf(result: object, depth = 0): string {
    return Object.entries(result)
        .map(([key, value]) => {
            const label = humanize(key).replace(/^./, (c) => c.toUpperCase());
            if (value && typeof value === 'object' && !Array.isArray(value) && depth < 1)
                return `${label}:\n${rowsOf(value, depth + 1).replace(/^/gm, '  ')}`;
            return `${label}: ${typeof value === 'object' ? JSON.stringify(value) : String(value)}`;
        })
        .join('\n');
}

/** A file extension for a MIME type: "audio/wav" → wav, "audio/mpeg" → mp3, "text/plain" → txt. */
export function extensionOf(mime: string) {
    const sub = mime.split(';')[0].split('/')[1]?.toLowerCase() ?? '';
    if (sub.includes('svg')) return 'svg';
    if (sub.includes('json')) return 'json';
    const known: Record<string, string> = {
        mpeg: 'mp3',
        'x-wav': 'wav',
        wave: 'wav',
        plain: 'txt',
        jpeg: 'jpg',
    };
    return known[sub] ?? (/^[a-z0-9]+$/.test(sub) ? sub : 'txt');
}
console.assert(
    extensionOf('audio/wav') === 'wav' &&
        extensionOf('audio/mpeg') === 'mp3' &&
        extensionOf('image/svg+xml') === 'svg' &&
        extensionOf('text/plain;charset=utf-8') === 'txt' &&
        extensionOf('application/x-thing') === 'txt',
    'extensionOf',
);

/**
 * The Regex tester's pattern work in a worker, ended after the API's time limit (counted once the
 * worker has loaded), so a pattern that backtracks forever never runs on the main thread.
 */
const runRegexInWorker: RegexRunner = (name, args) =>
    new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./regex.worker.ts', import.meta.url), {
            type: 'module',
        });
        let timer: number | undefined;
        const end = () => {
            window.clearTimeout(timer);
            worker.terminate();
        };
        worker.onerror = () => {
            end();
            reject(new Error('The pattern couldn’t run here; try again.'));
        };
        worker.onmessage = ({
            data,
        }: MessageEvent<'ready' | { value: unknown } | { error: string }>) => {
            if (data !== 'ready') {
                end();
                if ('error' in data) reject(new Error(data.error));
                else resolve(data.value);
                return;
            }
            timer = window.setTimeout(() => {
                end();
                reject(new Error(REGEX_TIMEOUT_MESSAGE));
            }, REGEX_TIMEOUT_MS);
            worker.postMessage({ name, args });
        };
    });

/** The data, if the chat can save it (IndexedDB stores only what structuredClone copies). */
function keepable(data: unknown) {
    try {
        return structuredClone(data);
    } catch {
        return undefined;
    }
}

/** Run a tool action on its input(s) with the settings read or chosen. */
export async function runToolAction(
    action: Action,
    inputs: readonly string[],
    settings: Args,
): Promise<ToolOutput> {
    const { endpoint: e, schema, required } = action.tool!;
    const missing = missingRequired(settings, required, schema);
    if (missing.length)
        throw new Error(`Fill in ${missing.join(', ')} under Change settings, then run it.`);
    setRegexRunner(runRegexInWorker); // set here, never on the server: it runs patterns with vm
    await e.ready?.();
    const options = toOptions(settings, schema);
    const body = e.pair
        ? { a: inputs[0] ?? '', b: inputs[1] ?? '', options }
        : e.input === 'none'
          ? { options }
          : { input: inputs[0] ?? '', options };
    const outcome = await runEndpoint(e, body);
    const label = action.label ?? e.summary;
    const secret = Boolean(e.secretReply);
    if (!outcome.ok) {
        // Validators answer unreadable input with a result, not an error
        if (outcome.result)
            return { summary: `${label}: not valid`, files: [], text: rowsOf(outcome.result) };
        const { message, line, col, hint } = outcome.error;
        throw new Error(
            [message, line ? `Line ${line}${col ? `, column ${col}` : ''}.` : '', hint ?? '']
                .filter(Boolean)
                .join(' '),
        );
    }
    const result = outcome.ran.result;
    const language = result.view.kind === 'code' ? result.view.language : undefined;
    // A short link's owner token is its only way to be revoked: shown with the link
    const text =
        secret && 'ownerToken' in outcome.result
            ? rowsOf(outcome.result)
            : (result.copy ?? rowsOf(outcome.result));
    const summary = result.meta ? `${label} · ${result.meta}` : label;
    // Text and Markdown to PDF: the page's PDF file when its fonts cover the text, else its print page
    if (result.printHtml !== undefined) {
        const print = markdownPage(result.printHtml, { title: 'document' });
        if (!result.plainPdf || !supportsPlainPdf(text))
            return { summary: `${label} · ready to print`, files: [], print };
        const pdf = await makePlainPdf(text);
        return {
            summary,
            files: [new File([pdf], result.filename, { type: 'application/pdf' })],
            print,
        };
    }
    const raw = e.raw?.(outcome.ran);
    const file = result.file
        ? new File([await (await fetch(result.file.dataUrl)).blob()], result.filename, {
              type: result.file.mime,
          })
        : raw && typeof raw.body !== 'string'
          ? new File([raw.body], `result.${extensionOf(raw.mime)}`, { type: raw.mime })
          : raw && raw.mime.includes('svg')
            ? new File([raw.body], 'result.svg', { type: raw.mime })
            : new File([text], result.copy ? result.filename : 'result.txt', {
                  type: result.copy ? result.mime : 'text/plain',
              });
    return {
        summary,
        files: [file],
        text: file.type.startsWith('image/') ? undefined : text,
        language,
        view: file.type.startsWith('image/') ? undefined : result.view,
        secret,
        task: e.task,
        data: keepable((result as { data?: unknown }).data ?? outcome.result),
    };
}
