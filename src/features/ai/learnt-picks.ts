/**
 * What the AI Workspace learnt from this user's own choices (docs/ai-request-understanding-plan.md,
 * stage 4): the request words of a pick that wasn't the proposed first option, with the action
 * picked. Kept in this browser's localStorage only; never in Save, Share, Library or a request.
 */
import { rankByMeaning } from './semantic-search';

const STORE = 'devtools-ai-learnt-picks';
const OFF = 'devtools-ai-learn-off';
/** Oldest dropped first. */
const CAP = 300;
/** MiniLM similarity from which a stored wording counts as the same request (same words: 1). */
export const NEAR = 0.8;
/** Picks of a near wording needed before the learnt choice outranks the model. */
export const OUTRANK_PICKS = 2;
/** Score a learnt choice gets when it outranks: above both cut-offs (0.45 text, 0.5 files). */
const OUTRANK_SCORE = 0.75;

interface Pick {
    /** The request words. */
    t: string;
    /** The action name picked. */
    a: string;
    at: number;
}

const read = (): Pick[] => {
    try {
        return JSON.parse(localStorage.getItem(STORE) ?? '[]') as Pick[];
    } catch {
        return [];
    }
};

export const learningOn = () => typeof localStorage !== 'undefined' && !localStorage.getItem(OFF);
export function setLearning(on: boolean) {
    if (on) localStorage.removeItem(OFF);
    else localStorage.setItem(OFF, '1');
}
export const learntCount = () => (typeof localStorage === 'undefined' ? 0 : read().length);
export const clearLearnt = () => localStorage.removeItem(STORE);

/**
 * Remember that these request words meant this action. Nothing is stored when learning is off,
 * the action handles secrets, or the words contain an input or a secret (only request words stay).
 * @param contained the inputs and secret values the words must not contain
 */
export function rememberPick(
    text: string,
    action: { name: string; tool?: { secretKeys: readonly string[]; secretInput: boolean } },
    contained: Iterable<string> = [],
) {
    const words = text.trim();
    if (!words || !learningOn()) return false;
    if (action.tool && (action.tool.secretKeys.length || action.tool.secretInput)) return false;
    for (const value of contained) {
        const v = value.trim();
        if (v.length >= 3 && words.includes(v)) return false;
    }
    const picks = [...read(), { t: words.slice(0, 300), a: action.name, at: Date.now() }];
    localStorage.setItem(STORE, JSON.stringify(picks.slice(-CAP)));
    return true;
}

/**
 * Score boosts by action name for a request's candidates. A stored wording at least NEAR the
 * request counts as one pick of its action. The most picked candidate outranks the model (and
 * clears the cut-off) from OUTRANK_PICKS picks; with fewer it moves up to just under the first.
 * An empty map, and no model call, when nothing learnt applies.
 */
export async function learntBoosts(
    text: string,
    candidates: readonly { id: string; score: number }[],
): Promise<Map<string, number>> {
    const boosts = new Map<string, number>();
    if (!learningOn()) return boosts;
    const ids = new Set(candidates.map((c) => c.id));
    const picks = read().filter((p) => ids.has(p.a));
    if (!picks.length) return boosts;
    const hits = await rankByMeaning(
        text,
        picks.map((p, i) => ({ id: String(i), text: p.t })),
    );
    const count = new Map<string, number>();
    for (const hit of hits)
        if (hit.score >= NEAR) {
            const action = picks[Number(hit.id)].a;
            count.set(action, (count.get(action) ?? 0) + 1);
        }
    const [best] = [...count].sort((a, b) => b[1] - a[1]);
    if (!best) return boosts;
    const [action, n] = best;
    const own = candidates.find((c) => c.id === action)!.score;
    const top = Math.max(...candidates.filter((c) => c.id !== action).map((c) => c.score), 0);
    // Outranking clears the settings re-rank too (it adds at most 0.12)
    const target = n >= OUTRANK_PICKS ? Math.max(top + 0.2, OUTRANK_SCORE) : top - 0.001;
    if (target > own) boosts.set(action, target - own);
    return boosts;
}

/** The hits with what was learnt added to their scores. */
export async function withLearnt<T extends { id: string; score: number }>(
    text: string,
    hits: T[],
): Promise<T[]> {
    const boosts = await learntBoosts(text, hits);
    return boosts.size
        ? hits.map((h) => ({ ...h, score: h.score + (boosts.get(h.id) ?? 0) }))
        : hits;
}
