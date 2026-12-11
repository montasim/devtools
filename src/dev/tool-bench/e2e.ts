/**
 * End to end: every request goes through the chat's own code — routeMessage (split, narrowing,
 * MiniLM, kind bonus, settings re-rank, the fits cut-off), then runToolAction or runAction with
 * the settings read — and the result is compared with the same task run on the test's expected
 * input and settings. Text tools are tried from several angles (pasted, follow-up, typed in five
 * shapes); images and PDFs with generated files. Results: docs/ai-workspace-e2e.md.
 */
import {
    ACTION_BY_NAME,
    ACTIONS,
    acceptsFile,
    type Action,
} from '@/features/ai/file-commands/actions';
import type { Args } from '@/features/ai/file-commands/settings';
import { checkSearchModel, useSearchModel } from '@/features/ai/semantic-search';
import { runToolAction, type ToolOutput } from '@/features/ai/tool-commands/plan';
import { loadToolActions, toolActionByName } from '@/features/ai/tool-commands/tool-actions';
import { routeMessage } from '@/features/ai/workspace/route';
import { runAction, runsInChat, runSteps, type Output } from '@/features/ai/workspace/run';
import { runEndpoint } from '@/features/api/endpoint';

import { score, type Test as ImageTest } from '../model-bench/score';
import imageTestSet from '../model-bench/tests.json';
import { mixedMessages } from './mixed';
import { readyExamples } from './answers';
import noneTests from './none.json';
import type { Test } from './task-actions';
import testSet from './tests.json';

const tests = testSet as Test[];
const imageTests = imageTestSet as ImageTest[];
// The web lookups the chat runs (chat: their action) are measured with the text tools' requests
const nones = (noneTests as { request: string; input: string | null; chat?: string }[]).filter(
    (n) => !n.chat,
);

// Runs on the bench page, or inside the app (import it from /src/dev/tool-bench/e2e.ts there):
// without the bench's elements it logs to the console and window.e2eStatus
const $ = (id: string) =>
    document.getElementById(id) ?? ({ textContent: '' } as Pick<HTMLElement, 'textContent'>);
const log = (s: string) => {
    $('log').textContent += s + '\n';
    (window as unknown as { e2eLog: string[] }).e2eLog?.push(s);
    console.log(s);
};
const status = (s: string) => {
    $('status').textContent = s;
    (window as unknown as { e2eStatus: string }).e2eStatus = s;
};
const pct = (n: number, d: number) => (d ? ((100 * n) / d).toFixed(1) + '%' : '–');
const textFile = (text: string, name = 'Pasted text.txt') =>
    new File([text], name, { type: 'text/plain' });
const signal = () => new AbortController().signal;

/** Run with a time limit: a hung engine is a failure, not a stuck bench. */
async function timed<T>(work: Promise<T>, ms = 30_000): Promise<T> {
    let timer = 0;
    try {
        return await Promise.race([
            work,
            new Promise<never>((_, reject) => {
                timer = window.setTimeout(
                    () => reject(new Error(`timed out after ${ms / 1000} s`)),
                    ms,
                );
            }),
        ]);
    } finally {
        clearTimeout(timer);
    }
}

// ── Comparing results

async function fingerprint(files: readonly File[]) {
    const { PDFDocument } = await import('pdf-lib');
    return Promise.all(
        files.map(async (f) =>
            // A PDF embeds its creation time: the same document differs in those bytes only
            f.type === 'application/pdf'
                ? `pdf:${(await PDFDocument.load(await f.arrayBuffer())).getPageCount()} pages:${f.size}`
                : print(f),
        ),
    );
}
async function print(f: File) {
    return `${f.type}:${f.size}:${hash(new Uint8Array(await f.arrayBuffer()))}`;
}
function hash(bytes: Uint8Array) {
    let h = 2166136261;
    for (const b of bytes) h = Math.imul(h ^ b, 16777619);
    return (h >>> 0).toString(16);
}
type Got =
    { ok: true; text: string; files: string[]; lines: number } | { ok: false; error: string };
async function settle(work: Promise<ToolOutput | Output>): Promise<Got> {
    try {
        const out = await timed(work);
        const text = out.text ?? '';
        return {
            ok: true,
            text,
            files: await fingerprint(out.files),
            lines: text.split('\n').length,
        };
    } catch (err) {
        return { ok: false, error: (err as Error).message };
    }
}
/** Same result: identical text and files; for random output, the same shape. */
function same(a: Got, b: Got, varies: boolean) {
    if (!a.ok || !b.ok) return false;
    if (varies)
        return (
            a.lines === b.lines &&
            Boolean(a.text || a.files.length) === Boolean(b.text || b.files.length)
        );
    return a.text === b.text && a.files.join() === b.files.join();
}

// ── Outcomes of one request from one angle

type Outcome =
    | 'right, as proposed' // fits, the right task first, its result identical to the expected one
    | 'right, after picking' // the right task shown (not first, or under the cut-off), identical result when picked
    | 'right task, wrong result' // the right task first and proposed, but its result differs or fails
    | 'right task picked, wrong result'
    | 'right task, asks for a value' // a required setting the request didn't give: the card asks
    | 'right task, ran (settings unchecked)' // ran with values the test doesn't list
    | 'no sample file' // a DOCX, PPTX, XLSX, HTML or AVIF request: no such file to attach here
    | 'wrong task proposed' // fits, another task first, the right one not among the three
    | 'not found' // the right task not among the three, nothing proposed
    | 'expected run failed'; // the reference run itself failed: a test or engine problem

interface Case {
    group: string;
    angle: string;
    id: string;
    message: string;
    outcome: Outcome;
    top: string;
    detail?: string;
}

const cases: Case[] = [];
const table = (rows: Case[], key: (c: Case) => string) => {
    const by: Record<string, Record<string, number>> = {};
    for (const c of rows) {
        const k = key(c);
        by[k] ??= { n: 0 };
        by[k].n++;
        by[k][c.outcome] = (by[k][c.outcome] ?? 0) + 1;
    }
    return Object.fromEntries(
        Object.entries(by).map(([k, v]) => [
            k,
            Object.fromEntries(
                Object.entries(v).map(([o, n]) => [o, o === 'n' ? n : `${n} (${pct(n, v.n)})`]),
            ),
        ]),
    );
};

// ── Text tools

interface Angle {
    angle: string;
    message: string;
    attached: File[];
    earlier: File[];
    inputs: string[];
}
function anglesOf(t: Test & { b?: string }): Angle[] {
    if (t.a !== undefined)
        return [
            {
                angle: 'two files',
                message: t.request,
                attached: [textFile(t.a, 'a.txt'), textFile(t.b ?? '', 'b.txt')],
                earlier: [],
                inputs: [t.a, t.b ?? ''],
            },
        ];
    if (t.input == null)
        return [{ angle: 'no input', message: t.request, attached: [], earlier: [], inputs: [] }];
    const input = t.input;
    return [
        {
            angle: 'pasted (chip)',
            message: t.request,
            attached: [textFile(input)],
            earlier: [],
            inputs: [input],
        },
        {
            angle: 'follow-up',
            message: t.request,
            attached: [],
            earlier: [textFile(input)],
            inputs: [input],
        },
        ...mixedMessages(t.request, input).map((m) => ({
            angle: `typed ${m.shape}`,
            message: m.message,
            attached: [],
            earlier: [],
            inputs: [input],
        })),
    ];
}

async function textTools() {
    const actions = await loadToolActions();
    log(`${actions.length} tool actions; ${tests.length} requests`);
    const expected = new Map<string, Got>();
    const random = new Set<string>();
    const t0 = performance.now();
    for (const [n, t] of tests.entries()) {
        const action = toolActionByName(`tool:${t.id}`);
        if (!action) {
            log(`no action for ${t.id}`);
            continue;
        }
        const varies =
            Boolean(action.tool!.endpoint.example.varies) ||
            Boolean(action.tool!.endpoint.secretReply);
        const ok = new Set([t.id, ...t.alsoOk].map((id) => `tool:${id}`));
        // Only the "settings" requests list every value they state; plain and casual ones list none
        const annotated = t.kind === 'settings';
        for (const a of anglesOf(t as Test & { b?: string })) {
            const routed = await routeMessage(a.message, a.attached, a.earlier);
            const step = routed.kind === 'tools' ? routed.step : null;
            const options = step?.options ?? [];
            const at = options.findIndex((o) => ok.has(o.action.name));
            const top =
                options[0]?.action.name.slice(5) ?? (routed.kind === 'files' ? 'files!' : 'none');
            const base = { group: 'text', angle: a.angle, id: t.id, message: a.message, top };
            if (at < 0) {
                cases.push({ ...base, outcome: step?.fits ? 'wrong task proposed' : 'not found' });
                continue;
            }
            const pick = options[at];
            const proposed = at === 0 && step!.fits;
            const right = proposed ? 'right, as proposed' : 'right, after picking';
            const wrong = proposed ? 'right task, wrong result' : 'right task picked, wrong result';
            if (pick.action.tool!.pageOnly) {
                cases.push({ ...base, outcome: right, detail: 'opens its page with the input' });
                continue;
            }
            const inputs = routed.kind === 'tools' ? routed.request.inputs : [];
            const got = await settle(runToolAction(pick.action, inputs, pick.settings));
            if (!got.ok && got.error.startsWith('Fill in')) {
                cases.push({ ...base, outcome: 'right task, asks for a value', detail: got.error });
                continue;
            }
            // The reference: the task picked (the test's or one it also accepts), on the test's
            // own input and settings, run twice to tell random output from a wrong one
            const key = `${pick.action.name}|${a.inputs.join('\u0000')}|${JSON.stringify(t.settings)}`;
            if (!expected.has(key)) {
                const first = await settle(
                    runToolAction(pick.action, a.inputs, t.settings as Args),
                );
                const again = await settle(
                    runToolAction(pick.action, a.inputs, t.settings as Args),
                );
                expected.set(key, first);
                if (first.ok && again.ok && !same(first, again, false)) random.add(key);
            }
            const want = expected.get(key)!;
            if (!want.ok && !want.error.startsWith('Fill in')) {
                // The test's own input or settings don't run: a test problem, not the chat's
                cases.push({ ...base, outcome: 'expected run failed', detail: want.error });
                continue;
            }
            const readSome = Object.keys(pick.settings).length > 0;
            if (!annotated && readSome) {
                // Values read from a request whose test lists none: it must run, it can't be compared
                const ran = got.ok && Boolean(got.text || got.files.length);
                cases.push({
                    ...base,
                    outcome: ran ? 'right task, ran (settings unchecked)' : wrong,
                    detail: ran
                        ? JSON.stringify(pick.settings)
                        : got.ok
                          ? 'empty result'
                          : got.error,
                });
                continue;
            }
            const same_ = want.ok && same(got, want, varies || random.has(key));
            cases.push({
                ...base,
                outcome: same_ ? right : wrong,
                detail: same_
                    ? undefined
                    : got.ok
                      ? `settings ${JSON.stringify(pick.settings)} want ${JSON.stringify(t.settings)}; input ${JSON.stringify(inputs).slice(0, 80)}`
                      : got.error,
            });
        }
        if (n % 100 === 99)
            log(`  ${n + 1} requests, ${((performance.now() - t0) / 1000).toFixed(0)} s`);
    }
}

/** Each tool action once through the chat's runner, on its documented example. */
async function textExamples() {
    const actions = await loadToolActions();
    const failed: string[] = [];
    let ran = 0;
    for (const action of actions) {
        const e = action.tool!.endpoint;
        if (action.tool!.pageOnly) continue;
        ran++;
        const body = e.example.body as {
            input?: string;
            a?: string;
            b?: string;
            options?: Record<string, unknown>;
        };
        const inputs = e.pair
            ? [body.a ?? '', body.b ?? '']
            : body.input != null
              ? [body.input]
              : [];
        // The example's API options as the chat's settings: booleans are On/Off there
        const settings: Args = Object.fromEntries(
            Object.entries(body.options ?? {}).map(([k, v]) => [
                k,
                typeof v === 'boolean'
                    ? v
                        ? 'On'
                        : 'Off'
                    : typeof v === 'number'
                      ? v
                      : typeof v === 'string'
                        ? v
                        : JSON.stringify(v),
            ]),
        );
        const chat = await settle(runToolAction(action, inputs, settings));
        await e.ready?.();
        const api = await runEndpoint(e, e.example.body);
        const want = api.ok ? (api.ran.result.copy ?? null) : null;
        if (!chat.ok) failed.push(`${action.name}: ${chat.error}`);
        else if (
            !e.example.varies &&
            !e.secretReply &&
            want !== null &&
            chat.text !== want &&
            chat.files.length === 0
        )
            failed.push(`${action.name}: chat text differs from the API's`);
    }
    return { ran, passed: ran - failed.length, failed };
}

// ── Images and PDFs

async function canvasFile(type: string, name: string) {
    const c = new OffscreenCanvas(640, 480);
    const g = c.getContext('2d')!;
    const grad = g.createLinearGradient(0, 0, 640, 480);
    grad.addColorStop(0, '#1d4ed8');
    grad.addColorStop(1, '#f59e0b');
    g.fillStyle = grad;
    g.fillRect(0, 0, 640, 480);
    g.fillStyle = '#ffffff';
    g.fillRect(80, 80, 200, 140);
    g.fillStyle = '#111827';
    g.font = 'bold 48px sans-serif';
    g.fillText('Sample 123', 300, 300);
    const blob = await c.convertToBlob({ type, quality: 0.9 });
    return new File([blob], name, { type });
}
async function pdfFile(name: string, pages: number, png: File) {
    const { PDFDocument, StandardFonts } = await import('pdf-lib');
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const image = await doc.embedPng(await png.arrayBuffer());
    for (let i = 1; i <= pages; i++) {
        const page = doc.addPage([595, 842]);
        page.drawText(`Page ${i} of ${name}. Invoice total 120.50 EUR.`, {
            x: 50,
            y: 780,
            size: 16,
            font,
        });
        page.drawText('The quick brown fox jumps over the lazy dog.', {
            x: 50,
            y: 740,
            size: 12,
            font,
        });
        if (i === 1) page.drawImage(image, { x: 50, y: 400, width: 320, height: 240 });
    }
    return new File([new Uint8Array(await doc.save())], name, { type: 'application/pdf' });
}
const GIF = Uint8Array.from(atob('R0lGODlhAgACAIAAAP8AAAAA/ywAAAAAAgACAAACAoRRADs='), (c) =>
    c.charCodeAt(0),
);
const SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="100"><rect width="200" height="100" fill="#1d4ed8"/><text x="20" y="60" font-size="32" fill="#fff">Sample</text></svg>';

/** A 2×2 24-bit BMP: canvas can't encode BMP. */
function bmp() {
    const b = new Uint8Array(70);
    const v = new DataView(b.buffer);
    b.set([0x42, 0x4d]);
    v.setUint32(2, 70, true);
    v.setUint32(10, 54, true);
    v.setUint32(14, 40, true);
    v.setInt32(18, 2, true);
    v.setInt32(22, 2, true);
    v.setUint16(26, 1, true);
    v.setUint16(28, 24, true);
    v.setUint32(34, 16, true);
    b.set([0, 0, 255, 0, 255, 0, 0, 0, 255, 0, 0, 255, 255, 255, 0, 0], 54);
    return b;
}

async function samples() {
    const png = await canvasFile('image/png', 'photo.png');
    return {
        png,
        jpeg: await canvasFile('image/jpeg', 'photo.jpg'),
        webp: await canvasFile('image/webp', 'photo.webp'),
        gif: new File([GIF], 'anim.gif', { type: 'image/gif' }),
        svg: new File([SVG], 'logo.svg', { type: 'image/svg+xml' }),
        bmp: new File([bmp()], 'scan.bmp', { type: 'image/bmp' }),
        pdf: await pdfFile('report.pdf', 30, png),
        pdf2: await pdfFile('appendix.pdf', 2, png),
    };
}
type Samples = Awaited<ReturnType<typeof samples>>;

/** The files a request about this action would come with. */
function filesFor(action: Action, s: Samples): File[] {
    const slug = action.name;
    if (slug === 'pdf_merge' || slug === 'pdf_interleave') return [s.pdf, s.pdf2];
    if (slug === 'pdf_images_to_pdf' || /^image_(combine|compare|stitch_)/.test(slug))
        return [s.png, s.jpeg];
    const one = [s.png, s.jpeg, s.webp, s.gif, s.svg, s.bmp, s.pdf].find((f) =>
        acceptsFile(action, f),
    );
    return one ? [one] : [];
}

/** A file the chat hands back must open: images decode, PDFs load. */
async function opens(files: readonly File[]) {
    const { PDFDocument } = await import('pdf-lib');
    for (const f of files) {
        if (!f.size) return `${f.name} is empty`;
        try {
            if (f.type === 'application/pdf') await PDFDocument.load(await f.arrayBuffer());
            else if (f.type.startsWith('image/') && f.type !== 'image/svg+xml')
                (await createImageBitmap(f)).close();
        } catch (err) {
            return `${f.name} (${f.type}) doesn't open: ${(err as Error).message}`;
        }
    }
    return '';
}

/**
 * PDF actions that render pages (pdf.js) stall in a hidden tab: Chrome throttles its timers to
 * about once a minute. Run them only while the page is on screen.
 */
const RENDERS = ['pdf_to_jpg', 'pdf_to_png', 'pdf_to_webp', 'pdf_rasterize', 'pdf_grayscale'];
const renderWhileHidden = (action: Action, args: Args) =>
    document.visibilityState === 'hidden' &&
    (RENDERS.includes(action.name) ||
        (action.name === 'pdf_crop' && args.method === 'Detect white space'));

/** Settings a request would give: the first bench answer's for this action (pages "2-3"…). */
function typicalArgs(action: Action): Args {
    for (const t of imageTests)
        for (const call of t.answers[0] ?? [])
            if (call.name === action.name && Object.keys(call.args).length)
                return call.args as Args;
    return {};
}

/** Each image and PDF action that runs in the chat, once, on its sample with typical settings. */
async function fileActions(s: Samples) {
    const failed: string[] = [];
    const pageOnly: string[] = [];
    let ran = 0;
    for (const action of ACTIONS) {
        if (renderWhileHidden(action, typicalArgs(action))) {
            log(`  – ${action.name}: not run, it renders pages and this page is hidden`);
            continue;
        }
        if (!runsInChat(action)) {
            pageOnly.push(action.name);
            continue;
        }
        const files = filesFor(action, s);
        if (!files.length) {
            failed.push(`${action.name}: no sample file it takes (${action.accept})`);
            continue;
        }
        ran++;
        const started = performance.now();
        status(`running ${action.name}`);
        try {
            const out = await timed(
                runAction(action, files, typicalArgs(action), signal()),
                180_000,
            );
            const ms = performance.now() - started;
            if (ms > 5000) log(`  ${action.name}: ${(ms / 1000).toFixed(1)} s`);
            status(
                `opening what ${action.name} gave: ${out.files.map((f) => `${f.type} ${f.size} B`).join(', ')}`,
            );
            const problem =
                !out.files.length && !out.text && !out.empty
                    ? 'no file and no text'
                    : await timed(opens(out.files), 20_000);
            if (problem) failed.push(`${action.name}: ${problem}`);
        } catch (err) {
            failed.push(`${action.name}: ${(err as Error).message}`);
        }
        if (failed.at(-1)?.startsWith(action.name)) log(`  ✗ ${failed.at(-1)}`);
    }
    return { ran, passed: ran - failed.length, failed, pageOnly };
}

async function imageRequests(s: Samples) {
    for (const [n, t] of imageTests.entries()) {
        if (n % 50 === 49) log(`  ${n + 1} requests`);
        const answer = t.answers[0];
        const first = answer[0] ? ACTION_BY_NAME.get(answer[0].name)! : undefined;
        const files = first ? filesFor(first, s) : [s.png];
        if (first && !files.length) {
            cases.push({
                group: `image/PDF ${t.kind}`,
                angle: '-',
                id: String(t.id),
                message: t.text,
                top: '-',
                outcome: 'no sample file',
                detail: first.accept,
            });
            continue;
        }
        const routed = await routeMessage(t.text, files, []);
        const steps = routed.kind === 'files' ? routed.steps : [];
        const base = {
            group: t.kind === 'none' ? 'image/PDF, out of scope' : `image/PDF ${t.kind}`,
            angle: files[0]?.type ?? '-',
            id: String(t.id),
            message: t.text,
        };
        const top =
            steps.map((st) => st.options[0]?.action.name ?? '?').join(' → ') ||
            (routed.kind === 'tools' ? 'tools!' : 'none');
        if (t.kind === 'none') {
            const proposed = steps.length > 0 && steps.every((st) => st.fits);
            cases.push({
                ...base,
                top,
                outcome: proposed ? 'wrong task proposed' : 'right, as proposed',
            });
            continue;
        }
        if (steps.length !== answer.length) {
            cases.push({
                ...base,
                top,
                outcome: steps.every((st) => st.fits) ? 'wrong task proposed' : 'not found',
                detail: `${steps.length} steps, want ${answer.length}`,
            });
            continue;
        }
        const at = steps.map((st, i) =>
            st.options.findIndex((o) => o.action.name === answer[i].name),
        );
        if (at.some((i) => i < 0)) {
            cases.push({
                ...base,
                top,
                outcome: steps.every((st) => st.fits) ? 'wrong task proposed' : 'not found',
            });
            continue;
        }
        const proposed = at.every((i) => i === 0) && steps.every((st) => st.fits);
        const picks = steps.map((st, i) => st.options[at[i]]);
        // Settings as the model bench scores them
        const reply = picks
            .map(
                (p) =>
                    `<tool_call>\n${JSON.stringify({ name: p.action.name, arguments: p.settings })}\n</tool_call>`,
            )
            .join('\n');
        const settingsRight = score(t, reply, 'qwen', ACTION_BY_NAME).settings;
        const skipped = [
            ...picks,
            ...answer.map((c) => ({
                action: ACTION_BY_NAME.get(c.name)!,
                settings: c.args as Args,
            })),
        ].find((p) => renderWhileHidden(p.action, p.settings));
        if (skipped)
            cases.push({
                ...base,
                top,
                outcome: settingsRight
                    ? proposed
                        ? 'right, as proposed'
                        : 'right, after picking'
                    : proposed
                      ? 'right task, wrong result'
                      : 'right task picked, wrong result',
                detail: `not run: ${skipped.action.name} renders pages, and this page is hidden`,
            });
        if (skipped) continue;
        if (!picks.every((p) => runsInChat(p.action))) {
            // Opens its page with the file and settings: routing and settings are all the chat decides
            cases.push({
                ...base,
                top,
                outcome: settingsRight
                    ? proposed
                        ? 'right, as proposed'
                        : 'right, after picking'
                    : proposed
                      ? 'right task, wrong result'
                      : 'right task picked, wrong result',
                detail: settingsRight
                    ? 'opens its page'
                    : `opens its page; settings ${JSON.stringify(picks.map((p) => p.settings))} want ${JSON.stringify(answer.map((c) => c.args))}`,
            });
            continue;
        }
        const want = await settle(
            timed(
                runSteps(
                    answer.map((c) => ({
                        action: ACTION_BY_NAME.get(c.name)!,
                        settings: c.args as Args,
                    })),
                    files,
                    signal(),
                ),
                90_000,
            ),
        );
        if (!want.ok) {
            cases.push({ ...base, top, outcome: 'expected run failed', detail: want.error });
            continue;
        }
        const got = await settle(timed(runSteps(picks, files, signal()), 90_000));
        const right = same(got, want, false);
        cases.push({
            ...base,
            top,
            outcome: right
                ? proposed
                    ? 'right, as proposed'
                    : 'right, after picking'
                : proposed
                  ? 'right task, wrong result'
                  : 'right task picked, wrong result',
            detail: right
                ? undefined
                : got.ok
                  ? `settings ${JSON.stringify(picks.map((p) => p.settings))} want ${JSON.stringify(answer.map((c) => c.args))}`
                  : got.error,
        });
    }
}

// ── Out of scope text requests

async function outOfScope() {
    for (const n of nones) {
        const attached = n.input ? [textFile(n.input)] : [];
        const routed = await routeMessage(n.request, attached, []);
        const step = routed.kind === 'tools' ? routed.step : null;
        cases.push({
            group: 'text, out of scope',
            angle: n.input ? 'pasted (chip)' : 'no input',
            id: '-',
            message: n.request,
            top: step?.options[0]?.action.name.slice(5) ?? 'none',
            outcome: step?.fits ? 'wrong task proposed' : 'right, as proposed',
        });
    }
}

type Part = 'examples' | 'files' | 'text' | 'images' | 'none';
const PARTS: Part[] = ['examples', 'files', 'text', 'images', 'none'];

export async function runE2E(parts: Part[] = PARTS) {
    $('log').textContent = '';
    (window as unknown as { e2eLog: string[] }).e2eLog = [];
    cases.length = 0;
    await checkSearchModel({ warm: false });
    const { status } = useSearchModel.getState();
    if (status !== 'downloaded' && status !== 'ready')
        return log(`MiniLM is not on this origin (${status}): stopped, nothing downloaded.`);
    // Routing as the chat has it once its example requests are ready
    await readyExamples(log);
    const out: Record<string, unknown> = {};
    const t0 = performance.now();
    if (parts.includes('examples')) {
        log('Text tools: documented examples through the chat runner…');
        out.textExamples = await textExamples();
        log(JSON.stringify(out.textExamples).slice(0, 600));
    }
    log('Making sample files…');
    const s = await samples();
    log(
        `  ${Object.values(s)
            .map((f) => `${f.name} ${f.size} B`)
            .join(', ')}`,
    );
    if (parts.includes('files')) {
        log('Images and PDFs: each action once on a sample…');
        out.fileActions = await fileActions(s);
        log(JSON.stringify(out.fileActions).slice(0, 3000));
    }
    if (parts.includes('text')) {
        log('Text tools: every request from every angle…');
        await textTools();
    }
    if (parts.includes('images')) {
        log('Images and PDFs: every request…');
        await imageRequests(s);
    }
    if (parts.includes('none')) {
        log('Out of scope…');
        await outOfScope();
    }
    out.byGroup = table(cases, (c) => c.group);
    out.byAngle = table(
        cases.filter((c) => c.group === 'text'),
        (c) => c.angle,
    );
    out.seconds = Math.round((performance.now() - t0) / 1000);
    out.cases = cases;
    (window as unknown as { e2e: unknown }).e2e = out;
    log(`\nby group: ${JSON.stringify(out.byGroup, null, 1)}`);
    log(`\ntext, by angle: ${JSON.stringify(out.byAngle, null, 1)}`);
    log(`\ndone in ${out.seconds} s: window.e2e`);
    return out;
}
