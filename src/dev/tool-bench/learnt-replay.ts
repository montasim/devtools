/**
 * Replay of learning from the user's picks (docs/ai-request-understanding-plan.md, stage 4):
 * for every request whose right task isn't proposed first, the user picks it, the same or a near
 * wording comes again, and we check where the task lands. Then every request is routed with all
 * those picks learnt at once, to see what the learning breaks for other requests. Also: Clear
 * empties the store, and nothing is stored for secret tasks or for words holding the input.
 *
 * In the app (MiniLM on the device, nothing downloaded), in the console:
 *   (await import('/src/dev/tool-bench/learnt-replay.ts')).runLearntReplay()
 * The learnt picks already in this browser are put back afterwards.
 */
import { ACTION_BY_NAME, acceptsFile } from '@/features/ai/file-commands/actions';
import { planRequest, type Step } from '@/features/ai/file-commands/plan';
import {
    clearLearnt,
    learningOn,
    learntCount,
    rememberPick,
    setLearning,
} from '@/features/ai/learnt-picks';
import { checkSearchModel, useSearchModel } from '@/features/ai/semantic-search';
import { planToolRequest } from '@/features/ai/tool-commands/plan';
import { loadToolActions, toolActionByName } from '@/features/ai/tool-commands/tool-actions';

import type { Test as ImageTest } from '../model-bench/score';
import imageTestSet from '../model-bench/tests.json';
import type { Test } from './task-actions';
import testSet from './tests.json';

const STORE = 'devtools-ai-learnt-picks';
const pct = (n: number, d: number) => (d ? `${((100 * n) / d).toFixed(1)}%` : '–');
const asText = (v: unknown) => (typeof v === 'string' ? v : JSON.stringify(v));

interface Case {
    group: 'text' | 'files';
    text: string;
    /** Right action names. */
    ok: Set<string>;
    plan: (text: string) => Promise<Step | undefined>;
    action: Parameters<typeof rememberPick>[1];
}

const FILES = [
    { name: 'a.png', type: 'image/png' },
    { name: 'a.jpg', type: 'image/jpeg' },
    { name: 'a.pdf', type: 'application/pdf' },
    { name: 'a.gif', type: 'image/gif' },
    { name: 'a.webp', type: 'image/webp' },
    { name: 'a.svg', type: 'image/svg+xml' },
    { name: 'a.heic', type: 'image/heic' },
    { name: 'a.avif', type: 'image/avif' },
];

async function cases(): Promise<Case[]> {
    await loadToolActions();
    const out: Case[] = [];
    for (const t of testSet as Test[]) {
        const action = toolActionByName(`tool:${t.id}`);
        if (!action) continue;
        const inputs = t.input == null ? [] : [asText(t.input)];
        out.push({
            group: 'text',
            text: t.request,
            ok: new Set([t.id, ...t.alsoOk].map((id) => `tool:${id}`)),
            plan: async (text) => (await planToolRequest({ text, inputs })) ?? undefined,
            action,
        });
    }
    for (const t of imageTestSet as ImageTest[]) {
        if (t.kind !== 'single') continue;
        const names = new Set(t.answers.flatMap((a) => (a.length === 1 ? [a[0].name] : [])));
        const action = ACTION_BY_NAME.get([...names][0]);
        const file = action && FILES.find((f) => acceptsFile(action, f));
        if (!action || !file) continue;
        out.push({
            group: 'files',
            text: t.text,
            ok: names,
            plan: async (text) => (await planRequest(text, file))[0],
            action,
        });
    }
    return out;
}

/** Where the right task is: proposed first, first under the cut-off, among the options, or not. */
function place(step: Step | undefined, ok: Set<string>) {
    const i = step?.options.findIndex((o) => ok.has(o.action.name)) ?? -1;
    return i === 0 && step!.fits ? 'proposed' : i >= 0 ? 'shown' : 'missing';
}

/** Small changes of wording that should count as the same request. */
const near = (text: string) => [`please ${text}`, `can you ${text.replace(/[?.!]$/, '')}`];

export async function runLearntReplay() {
    await checkSearchModel({ warm: true });
    const { status } = useSearchModel.getState();
    if (status === 'absent' || status === 'unsupported' || status === 'unknown')
        return console.log(
            `MiniLM is not on this origin (${status}): stopped, nothing downloaded.`,
        );
    while (useSearchModel.getState().status !== 'ready')
        await new Promise((r) => setTimeout(r, 200));

    const saved = localStorage.getItem(STORE);
    const wasOn = learningOn();
    setLearning(true);
    const log: string[] = [];
    const say = (s: string) => (log.push(s), console.log(s));
    try {
        // Checks that need no model
        clearLearnt();
        const secret = (await loadToolActions()).find((a) => a.tool!.secretKeys.length);
        const checks = {
            secretNotStored: !!secret && !rememberPick('make it secret', secret) && !learntCount(),
            inputNotStored:
                !rememberPick('format {"a":1} please', [...ACTION_BY_NAME.values()][0], [
                    '{"a":1}',
                ]) && !learntCount(),
            offNotStored: (() => {
                setLearning(false);
                const stored = rememberPick('rotate it', [...ACTION_BY_NAME.values()][0]);
                setLearning(true);
                return !stored && !learntCount();
            })(),
            clearEmpties: (() => {
                rememberPick('rotate it', [...ACTION_BY_NAME.values()][0]);
                const before = learntCount();
                clearLearnt();
                return before === 1 && learntCount() === 0 && localStorage.getItem(STORE) === null;
            })(),
        };
        say(`Checks: ${JSON.stringify(checks)}`);

        const all = await cases();
        clearLearnt();
        const before: string[] = [];
        for (const c of all) before.push(place(await c.plan(c.text), c.ok));
        // Only a shown option can be picked in the card: the rest can't be learnt from
        const wrong = all.filter((_, i) => before[i] === 'shown');
        const count = (cs: Case[], g: string) => cs.filter((c) => c.group === g).length;
        const unshown = all.filter((_, i) => before[i] === 'missing');
        say(
            `${all.length} requests; right task shown but not proposed for ${wrong.length} (text ${count(wrong, 'text')}, files ${count(wrong, 'files')}); not among the options, so not pickable, ${unshown.length} (text ${count(unshown, 'text')}, files ${count(unshown, 'files')})`,
        );

        const tally: Record<string, Record<string, number>> = {};
        const add = (key: string, where: string) => {
            tally[key] ??= { proposed: 0, shown: 0, missing: 0 };
            tally[key][where]++;
        };
        // The user picks the right option on screen (it may be an also-right twin of the expected one)
        const shown = new Map<Case, Case['action']>();
        for (const c of wrong)
            shown.set(
                c,
                (await c.plan(c.text))!.options.find((o) => c.ok.has(o.action.name))!.action,
            );
        for (const c of wrong) {
            clearLearnt();
            rememberPick(c.text, shown.get(c)!);
            add(`${c.group} · same wording, 1 pick`, place(await c.plan(c.text), c.ok));
            for (const n of near(c.text))
                add(`${c.group} · near wording, 1 pick`, place(await c.plan(n), c.ok));
            rememberPick(c.text, shown.get(c)!);
            add(`${c.group} · same wording, 2 picks`, place(await c.plan(c.text), c.ok));
            for (const n of near(c.text))
                add(`${c.group} · near wording, 2 picks`, place(await c.plan(n), c.ok));
            // Another test request for the same task, worded differently: learning may not reach it
            for (const [i, o] of all.entries())
                if (o !== c && o.action.name === c.action.name && before[i] !== 'proposed')
                    add(`${c.group} · other wording, 2 picks`, place(await o.plan(o.text), o.ok));
        }
        for (const [key, t] of Object.entries(tally)) {
            const n = t.proposed + t.shown + t.missing;
            say(
                `${key}: proposed ${pct(t.proposed, n)}, among the options ${pct(t.shown, n)}, missing ${pct(t.missing, n)} (n ${n})`,
            );
        }

        // Everything learnt at once (each correction picked twice): what changes for the rest?
        clearLearnt();
        for (const c of wrong) for (let k = 0; k < 2; k++) rememberPick(c.text, shown.get(c)!);
        say(`Stored ${learntCount()} picks (cap 300: the oldest dropped)`);
        let fixed = 0;
        let broken = 0;
        for (const [i, c] of all.entries()) {
            const now = place(await c.plan(c.text), c.ok);
            if (before[i] !== 'proposed' && now === 'proposed') fixed++;
            if (before[i] === 'proposed' && now !== 'proposed') broken++;
        }
        say(`All learnt: ${fixed} more proposed right, ${broken} right ones lost`);
        return { checks, tally, fixed, broken, log };
    } finally {
        if (saved === null) clearLearnt();
        else localStorage.setItem(STORE, saved);
        setLearning(wasOn);
    }
}
