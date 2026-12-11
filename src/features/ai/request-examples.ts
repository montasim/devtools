/**
 * Example requests: how people ask for each task, and things DevTools doesn't do. A request is
 * matched to its closest example by meaning, on this device (docs/ai-request-understanding-plan.md,
 * stage 1). The examples are embedded once by the search model and cached.
 */
import { indexExamples, matchExamples, useExampleIndex, useSearchModel } from './semantic-search';

/**
 * Target id → its task and requests. Ids: "tool:<tool>/<slug>" (text tools), an action name
 * (images, PDFs), "page:<task>" (tasks that work on their own page only), "none:<group>" (not
 * offered: no task). Written as people ask, apart from the benches' test requests.
 */
type Examples = Record<string, { task?: string; examples: string[] }>;

let targets: string[] = [];
const taskOf = new Map<string, string>();
let loading: Promise<void> | null = null;

/** Starts embedding the examples once the search model is ready (no-op after the first time). */
export function prepareExamples() {
    if (useSearchModel.getState().status !== 'ready') return;
    loading ??= import('./request-examples.json').then(({ default: examples }) => {
        const items = Object.entries(examples as Examples).flatMap(([id, target]) => {
            if (target.task) taskOf.set(id, target.task);
            return target.examples.map((text) => ({ id, text }));
        });
        targets = items.map((item) => item.id);
        indexExamples(items);
    });
}

/** Are the examples ready to match against? */
export const examplesReady = () => useExampleIndex.getState().status === 'ready';

/** Each target's best example score for the text; null while the examples aren't ready. */
export async function exampleScores(text: string): Promise<Map<string, number> | null> {
    prepareExamples();
    const scores = await matchExamples(text);
    if (!scores) return null;
    const best = new Map<string, number>();
    scores.forEach((score, row) => {
        const id = targets[row];
        if (score > (best.get(id) ?? -1)) best.set(id, score);
    });
    return best;
}

/** The best "not offered" group and its score. */
export function notOffered(best: Map<string, number>) {
    let top: { group: string; score: number } | null = null;
    for (const [id, score] of best)
        if (id.startsWith('none:') && score > (top?.score ?? -1))
            top = { group: id.slice(5), score };
    return top;
}

/** The best page-only tasks ("page:<task>") with their scores, best first. */
export const pageTasks = (best: Map<string, number>, n = 3) =>
    [...best]
        .filter(([id]) => id.startsWith('page:'))
        .sort((a, b) => b[1] - a[1])
        .slice(0, n)
        .map(([id, score]) => ({ task: id.slice(5), score }));

/** Each task's best example score for the text (⌘K); null while the examples aren't ready. */
export async function taskScores(text: string): Promise<Map<string, number> | null> {
    const best = await exampleScores(text);
    if (!best) return null;
    const byTask = new Map<string, number>();
    for (const [id, score] of best) {
        const task = taskOf.get(id);
        if (task && score > (byTask.get(task) ?? -1)) byTask.set(task, score);
    }
    return byTask;
}
