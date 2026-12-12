import { missingRequired, settingLabel } from '@/features/ai/tool-commands/params';
import { TASKS } from '@/features/json/tasks/registry';

import { type Answer, type Cutoffs, decide, type Evidence } from '../answers';
import { exampleScores, notOffered, pageTasks } from '../request-examples';
import { withLearnt } from '../learnt-picks';
import { rankByMeaning } from '../semantic-search';
import {
    ACTION_BY_NAME,
    ACTIONS,
    acceptsFile,
    secretKeysOf,
    shortlistText,
    type Action,
} from './actions';
import { HIDDEN } from '../workspace/chats';
import { type Args, fillSettings, rerank, splitSteps } from './settings';

/**
 * Below this MiniLM score a request is likely something no action does ("translate this PDF"):
 * the closest actions are shown to pick from, none is proposed. 0.35 proposed 54.5% of the
 * out-of-scope requests; 0.5 proposes 9.1%, and 67.0% of the rest right first instead of 76.1%
 * (docs/ai-workspace-e2e.md, chosen on both halves of the bench).
 */
const FITS = 0.5;
/**
 * The answer kinds' cut-offs for images and PDFs with the example requests, chosen on the even
 * half of the benches and checked on the odd half (docs/ai-request-understanding-plan.md).
 */
export const FILE_CUTOFFS: Cutoffs = {
    fits: 0.6,
    gap: 0.02,
    low: 0.35,
    pageGap: 0.05,
    noneGap: 0,
    none: 0.55,
};
/** Before the examples are ready: the descriptions alone, proposed from FITS, else the closest. */
export const withoutExamples = (fits: number): Cutoffs => ({
    fits,
    gap: 0,
    low: 0,
    pageGap: 1,
    noneGap: 1,
    none: 1,
});
/** A chain fits when its steps do on average and none is below this: the old cut-off. */
const STEP_FLOOR = 0.35;
const OPTIONS = 3;
/** MiniLM matches the settings re-ranking looks at, as in the bench. */
const CANDIDATES = 8;

export interface Option {
    action: Action;
    settings: Args;
}
export interface Step {
    text: string;
    /** Best match first. */
    options: Option[];
    /** Is the best match likely what was asked? */
    fits: boolean;
    /** What kind of answer it gets; a plan from before answers counts as match or choose. */
    answer?: Answer;
    /** For "page": the closest tasks that work on their own page. */
    pages?: string[];
    /** For "not-offered": the kind of request ("translate", "write"…). */
    group?: string;
    /** The scores the answer was decided from (measured by the benches). */
    evidence?: Evidence;
    /** What How it decided shows: the real ranking behind this step. */
    trace?: Trace;
}

/** The ranking behind a step, as the chat's How it decided shows it. */
export interface Trace {
    /** How many actions were in the running (those that take the input). */
    pool: number;
    /** The closest ones, best first, by their page names. */
    scores: { label: string; score: number }[];
    /** The one your past picks moved to the top, if they changed it. */
    learnt?: string;
    cutoffs: Cutoffs;
    /** Passwords in the request were left out of the matching. */
    passwords?: boolean;
}

/** The top of a ranking for a trace, named as the pages are. */
export const traceScores = (
    ranked: { id: string; score: number }[],
    name: (id: string) => string,
) => ranked.slice(0, 4).map((hit) => ({ label: name(hit.id), score: hit.score }));

/**
 * Each candidate's score: its description's, or its closest example request's when higher, and
 * the evidence for the answer.
 */
/** The user's own picks (stage 4) on top of a combined ranking, and the evidence they change. */
export async function withLearntRanking(
    text: string,
    { ranked, evidence }: ReturnType<typeof combine>,
) {
    const learnt = (await withLearnt(text, ranked)).sort((a, b) => b.score - a.score);
    return {
        ranked: learnt,
        /** The top your past picks put there, when it isn't the top before them. */
        learntTop: learnt[0] && learnt[0].id !== ranked[0]?.id ? learnt[0].id : undefined,
        evidence: { ...evidence, tool: learnt[0]?.score ?? 0, second: learnt[1]?.score ?? 0 },
    };
}

export function combine(
    hits: { id: string; score: number }[],
    examples: Map<string, number> | null,
    bonus: (id: string) => number = () => 0,
) {
    const ranked = hits
        .map((hit) => ({
            id: hit.id,
            score: Math.max(hit.score, examples?.get(hit.id) ?? 0) + bonus(hit.id),
        }))
        .sort((a, b) => b.score - a.score);
    const evidence: Evidence = {
        tool: ranked[0]?.score ?? 0,
        second: ranked[1]?.score ?? 0,
        page: examples ? (pageTasks(examples, 1)[0]?.score ?? 0) : 0,
        none: examples ? (notOffered(examples)?.score ?? 0) : 0,
    };
    return { ranked, evidence };
}

/** The answer's own fields: the page tasks or the kind of request, when it has them. */
export function answerFields(answer: Answer, examples: Map<string, number> | null) {
    if (answer === 'page' && examples) return { pages: pageTasks(examples).map((p) => p.task) };
    if (answer === 'not-offered' && examples) return { group: notOffered(examples)?.group };
    return {};
}

/**
 * The request without the passwords it names ("protect it with password Zq7vault"): a password is
 * noise to MiniLM. The settings are still read from the request itself.
 */
export function withoutPasswords(text: string) {
    const values = ACTIONS.filter((a) => a.secretKeys).flatMap((a) => {
        const settings = fillSettings(text, a);
        return a.secretKeys!.map((k) => settings[k]).filter((v) => typeof v === 'string');
    });
    return values.reduce<string>((out, v) => out.split(v).join(' '), text).replace(/\s+/g, ' ');
}

/** Can a request be described for this file (an image or a PDF)? */
export const takesRequests = (file: Pick<File, 'name' | 'type'>) =>
    ACTIONS.some((a) => acceptsFile(a, file));

/**
 * The steps of a request for this file, each with its three closest actions and their settings
 * read from the text. [] while the search model isn't ready.
 */
export async function planRequest(text: string, file: Pick<File, 'name' | 'type'>) {
    const offered = ACTIONS.filter((a) => acceptsFile(a, file));
    const ownTasks = new Set(offered.map((a) => a.task));
    const items = offered.map((a) => ({
        id: a.name,
        text: shortlistText(a),
    }));
    const rank = async (part: string) => {
        const query = withoutPasswords(part);
        const hits = await rankByMeaning(query, items);
        const examples = await exampleScores(query);
        // A page task one of the file's own actions does (social sizes) is that action, not its page
        for (const task of ownTasks) examples?.delete(`page:${task}`);
        const { ranked, evidence, learntTop } = await withLearntRanking(
            query,
            combine(hits, examples),
        );
        return Object.assign(ranked.slice(0, CANDIDATES), {
            evidence,
            examples,
            learntTop,
            passwords: query.trim() !== part.trim(),
        });
    };
    // One query at a time: the worker answers only the latest of a kind
    const rankAll = async (parts: string[]) => {
        const out = [];
        for (const part of parts) out.push(await rank(part));
        return out;
    };
    // Something DevTools doesn't do, or does on a tool's own page, is decided on the whole request
    // (a video or audio file has no actions here: it can only be one of those)
    const whole = await rank(text);
    const cut = whole.examples ? FILE_CUTOFFS : withoutExamples(FITS);
    const kind = decide(whole.evidence, cut);
    if (kind === 'not-offered' || kind === 'page' || (kind === 'unknown' && whole.length))
        return [stepOf(text, whole, kind, false, offered.length, cut)];
    if (!whole.length) return [];
    let parts = splitSteps(text);
    let ranked = parts.length === 1 ? [whole] : await rankAll(parts);
    // Two steps landing on the same action were one step ("crop it and keep the left side")
    if (parts.length > 1 && new Set(ranked.map((r) => r[0]?.id)).size < parts.length) {
        parts = [text];
        ranked = await rankAll(parts);
    }
    if (ranked.some((r) => !r.length)) return [];
    // MiniLM's own best scores: re-ranking reorders, it doesn't make a request fit
    const best = ranked.map((r) => r[0].score);
    const chainFits =
        best.reduce((a, b) => a + b, 0) / best.length >= cut.fits &&
        Math.min(...best) >= STEP_FLOOR;
    return parts.map((part, i) => {
        const own = decide(ranked[i].evidence, cut);
        // A chain's weaker step is proposed when the chain fits (no step is below STEP_FLOOR)
        const kind = own === 'match' || chainFits ? 'match' : own === 'unknown' ? own : 'choose';
        return stepOf(part, ranked[i], kind, kind === 'match', offered.length, cut);
    });
}

function stepOf(
    text: string,
    ranked: { id: string; score: number }[] & {
        examples: Map<string, number> | null;
        evidence: Evidence;
        learntTop?: string;
        passwords?: boolean;
    },
    answer: Answer,
    fits: boolean,
    pool: number,
    cutoffs: Cutoffs,
): Step {
    const name = (id: string) => labelOf({ action: ACTION_BY_NAME.get(id)!, settings: {} });
    return {
        text,
        options: rerank(
            text,
            ranked.map((hit) => ({ action: ACTION_BY_NAME.get(hit.id)!, score: hit.score })),
        )
            .slice(0, OPTIONS)
            .map(({ action, settings }) => ({ action, settings })),
        fits,
        answer,
        evidence: ranked.evidence,
        trace: {
            pool,
            scores: traceScores(ranked, name),
            learnt: ranked.learntTop && name(ranked.learntTop),
            cutoffs,
            passwords: ranked.passwords,
        },
        ...answerFields(answer, ranked.examples),
    };
}

/** The action as its page is named. */
export const labelOf = (option: Option) => option.action.label ?? TASKS[option.action.task].label;

/** The required settings a run would go without (a hidden one too): their labels, to ask for. */
export function missingOf({ action, settings }: Option) {
    if (action.tool) return missingRequired(settings, action.tool.required, action.tool.schema);
    return (action.required ?? [])
        .filter((k) => !String(settings[k] ?? '').trim() || settings[k] === HIDDEN)
        .map((k) => settingLabel(k, action.parameters.properties[k].description));
}

/** "Rotation (°): -90 · Flip: On", in the page's own labels; a password as dots. */
export function settingsText({ action, settings }: Option) {
    const secret = secretKeysOf(action);
    const shown = Object.entries(settings).map(([key, value]) => {
        if (secret.includes(key) && value !== '' && value !== HIDDEN) value = '••••••';
        const { description } = action.parameters.properties[key];
        const label = action.tool
            ? settingLabel(key, description)
            : description.replace(/ \((hex|optional|e\.g\.[^)]*)\)/, '');
        return `${label}: ${value}`;
    });
    return shown.length ? shown.join(' · ') : 'Default settings';
}
