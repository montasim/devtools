/**
 * The answer each test request gets in the AI Workspace (docs/ai-request-understanding-plan.md,
 * stage 1), with the scores it was decided from, through the chat's own routeMessage. Run in the
 * app's console: `await (await import('/src/dev/tool-bench/answers.ts')).collectAnswers()`.
 * It loads the search model if it is on this device, and waits for the examples (the first time
 * they take a minute or two to embed).
 */
import type { Answer, Evidence } from '@/features/ai/answers';
import type { Step } from '@/features/ai/file-commands/plan';
import { examplesReady, prepareExamples } from '@/features/ai/request-examples';
import { checkSearchModel, useExampleIndex, useSearchModel } from '@/features/ai/semantic-search';
import { routeMessage } from '@/features/ai/workspace/route';

import imageTestSet from '../model-bench/tests.json';
import answerTestSet from './answer-tests.json';
import noneTestSet from './none.json';
import toolTestSet from './tests.json';

export interface AnswerCase {
    /** Which test set, and how the request was given. */
    set: string;
    request: string;
    expect: Answer;
    /** Right targets: tool ids "tool:<id>", action names, or "page:<task>"; [] when none is. */
    ok: string[];
    steps: {
        answer?: Answer;
        evidence?: Evidence;
        top: string[];
        pages?: string[];
        group?: string;
    }[];
}

const textFile = (text: string) => new File([text], 'Pasted text.txt', { type: 'text/plain' });
const FILES = {
    image: () => new File([new Uint8Array(8)], 'photo.png', { type: 'image/png' }),
    pdf: () => new File([new Uint8Array(8)], 'report.pdf', { type: 'application/pdf' }),
    video: () => new File([new Uint8Array(8)], 'clip.mp4', { type: 'video/mp4' }),
    audio: () => new File([new Uint8Array(8)], 'voice.mp3', { type: 'audio/mpeg' }),
};

const stepsOf = (steps: (Step | null)[]): AnswerCase['steps'] =>
    steps.map((s) => ({
        answer: s?.answer,
        evidence: s?.evidence,
        top: s?.options.map((o) => o.action.name) ?? [],
        pages: s?.pages?.map((p) => `page:${p}`),
        group: s?.group,
    }));

async function route(request: string, files: File[]) {
    const r = await routeMessage(request, files, []);
    return stepsOf(r.kind === 'tools' ? [r.step] : r.steps);
}

/** Loads the search model (when it is on this device) and waits for the examples to be embedded. */
export async function readyExamples(log: (s: string) => void = console.log) {
    await checkSearchModel({ warm: true });
    const wait = () => new Promise((resolve) => setTimeout(resolve, 1000));
    for (let i = 0; i < 60 && useSearchModel.getState().status !== 'ready'; i++) await wait();
    if (useSearchModel.getState().status !== 'ready')
        throw new Error('The search model is not on this device');
    prepareExamples();
    for (let i = 0; i < 600 && !examplesReady(); i++) {
        if (i % 15 === 0)
            log(`examples: ${Math.round(useExampleIndex.getState().progress * 100)}%`);
        await wait();
    }
}

export async function collectAnswers(log: (s: string) => void = console.log) {
    await readyExamples(log);
    const cases: AnswerCase[] = [];
    for (const t of toolTestSet as {
        id: string;
        kind: string;
        request: string;
        input: string | null;
        alsoOk: string[];
    }[])
        cases.push({
            set: `text ${t.kind}`,
            request: t.request,
            expect: 'match',
            ok: [t.id, ...t.alsoOk].map((id) => `tool:${id}`),
            steps: await route(t.request, t.input ? [textFile(t.input)] : []),
        });
    log(`text: ${cases.length}`);
    for (const t of imageTestSet as {
        kind: string;
        text: string;
        answers: { name: string }[][];
    }[]) {
        const first = t.answers[0][0]?.name ?? '';
        const pdf = first.startsWith('pdf') || (!first && /\bpdf\b/i.test(t.text));
        cases.push({
            set: t.kind === 'none' ? 'image/PDF none' : `image/PDF ${t.kind}`,
            request: t.text,
            expect: t.kind === 'none' ? 'not-offered' : 'match',
            ok: t.answers.flatMap((a) => a.map((c) => c.name)),
            steps: await route(t.text, [pdf ? FILES.pdf() : FILES.image()]),
        });
    }
    log(`image/PDF: ${cases.length}`);
    for (const t of noneTestSet as {
        request: string;
        input: string | null;
        why: string;
        chat?: string;
    }[])
        cases.push({
            set: 'text none (old)',
            request: t.request,
            // The web lookups the chat runs; the other network tools work on their own page
            expect: t.chat ? 'match' : t.why === 'network' ? 'page' : 'not-offered',
            ok: t.chat ? [t.chat] : [],
            steps: await route(t.request, t.input ? [textFile(t.input)] : []),
        });
    for (const t of answerTestSet as {
        request: string;
        answer: Answer;
        ids: string[];
        file: keyof typeof FILES | 'text' | null;
    }[])
        cases.push({
            set: `held-out ${t.answer}`,
            request: t.request,
            expect: t.answer,
            ok: t.ids,
            steps: await route(t.request, t.file && t.file !== 'text' ? [FILES[t.file]()] : []),
        });
    log(`all: ${cases.length}`);
    return cases;
}
