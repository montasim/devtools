import { settingLabel } from '@/features/ai/tool-commands/params';
import { TASKS } from '@/features/json/tasks/registry';

import { withLearnt } from '../learnt-picks';
import { rankByMeaning } from '../semantic-search';
import { ACTION_BY_NAME, ACTIONS, acceptsFile, shortlistText, type Action } from './actions';
import { type Args, rerank, splitSteps } from './settings';

/**
 * Below this MiniLM score a request is likely something no action does ("translate this PDF"):
 * the closest actions are shown to pick from, none is proposed. 0.35 proposed 54.5% of the
 * out-of-scope requests; 0.5 proposes 9.1%, and 67.0% of the rest right first instead of 76.1%
 * (docs/ai-workspace-e2e.md, chosen on both halves of the bench).
 */
const FITS = 0.5;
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
}

/** Can a request be described for this file (an image or a PDF)? */
export const takesRequests = (file: Pick<File, 'name' | 'type'>) =>
    ACTIONS.some((a) => acceptsFile(a, file));

/**
 * The steps of a request for this file, each with its three closest actions and their settings
 * read from the text. [] while the search model isn't ready.
 */
export async function planRequest(text: string, file: Pick<File, 'name' | 'type'>) {
    const items = ACTIONS.filter((a) => acceptsFile(a, file)).map((a) => ({
        id: a.name,
        text: shortlistText(a),
    }));
    if (!items.length) return [];
    const rank = async (part: string) =>
        (await withLearnt(part, await rankByMeaning(part, items)))
            .sort((a, b) => b.score - a.score)
            .slice(0, CANDIDATES);
    // One query at a time: the worker answers only the latest of a kind
    const rankAll = async (parts: string[]) => {
        const out = [];
        for (const part of parts) out.push(await rank(part));
        return out;
    };
    let parts = splitSteps(text);
    let ranked = await rankAll(parts);
    // Two steps landing on the same action were one step ("crop it and keep the left side")
    if (parts.length > 1 && new Set(ranked.map((r) => r[0]?.id)).size < parts.length) {
        parts = [text];
        ranked = await rankAll(parts);
    }
    if (ranked.some((r) => !r.length)) return [];
    // MiniLM's own best scores: re-ranking reorders, it doesn't make a request fit
    const best = ranked.map((r) => r[0].score);
    const chainFits =
        best.reduce((a, b) => a + b, 0) / best.length >= FITS && Math.min(...best) >= STEP_FLOOR;
    return parts.map((part, i): Step => ({
        text: part,
        options: rerank(
            part,
            ranked[i].map((hit) => ({ action: ACTION_BY_NAME.get(hit.id)!, score: hit.score })),
        )
            .slice(0, OPTIONS)
            .map(({ action, settings }) => ({ action, settings })),
        fits: best[i] >= FITS || chainFits,
    }));
}

/** The action as its page is named. */
export const labelOf = (option: Option) => option.action.label ?? TASKS[option.action.task].label;

/** "Rotation (°): -90 · Flip: On", in the page's own labels. */
export function settingsText({ action, settings }: Option) {
    const shown = Object.entries(settings).map(([key, value]) => {
        const { description } = action.parameters.properties[key];
        const label = action.tool
            ? settingLabel(key, description)
            : description.replace(/ \((hex|e\.g\.[^)]*)\)/, '');
        return `${label}: ${value}`;
    });
    return shown.length ? shown.join(' · ') : 'Default settings';
}
