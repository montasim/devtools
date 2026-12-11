/**
 * Every tool task with a REST endpoint as an action the AI workspace can pick and run on this
 * device, through the endpoint's own engine (the page and the API run the same one). The list is
 * loaded with import() on the first text request: it holds every tool's engine (about 850 KB
 * gzipped, docs/ai-workspace-tools-plan.md). Tasks that need the network or the server are left
 * out, except the read-only web lookups and the URL shortener (LIVE_IN_CHAT): the card says the
 * address goes to the DevTools server before they run.
 */
import { z } from 'zod';

import type { Action } from '@/features/ai/file-commands/actions';
import { noOptions, type Endpoint } from '@/features/api/endpoint';
import { TASKS, TOOLS, type ToolId } from '@/features/json/tasks/registry';

import { CHAT_ENDPOINTS } from './chat-actions';
import { detect, type Kind } from './detect';
import { paramOf, shownDefault, type SchemaOption } from './params';

export interface ToolMeta {
    endpoint: Endpoint;
    toolId: ToolId;
    /** The kinds of text it takes (detect() on its documented example); empty: no input. */
    kinds: ReadonlySet<Kind>;
    schema: Record<string, SchemaOption>;
    /** Its input is a password, key or token: kept out of the saved chat. */
    secretInput: boolean;
    /** Setting keys that hold a password, key or secret: kept out of the saved chat. */
    secretKeys: readonly string[];
    /** Settings it can't run without (no default): the card asks for them before Run. */
    required: readonly string[];
    /** Runs only in its page (the browser can't run its engine here). */
    pageOnly: boolean;
    /** Sends its input to the DevTools server, which looks it up on the web. */
    server: boolean;
    /** Chat-only text task (chat-actions.ts): asked for without its text, the card asks for it. */
    asksText?: boolean;
}

export const TOOL_PREFIX = 'tool:';
export const isToolName = (name: string) => name.startsWith(TOOL_PREFIX);

/** Color convert runs only in its page: its browser result differs from its documented one. */
const PAGE_ONLY = new Set(['color/convert']);
/**
 * Live tasks the chat runs: they only read public facts about an address, or (the shortener)
 * make a link whose owner token is shown once. Requests the user writes (API builder, cURL,
 * GraphQL), inboxes and shares stay on their pages.
 */
const LIVE_IN_CHAT = new Set([
    'og/preview',
    'dns/lookup',
    'whois/lookup',
    'ssl/check',
    'http-headers/security',
    'cors/check',
    'robots/fetch',
    'robots/sitemap',
    'rss/url',
    'url-shortener/shorten',
]);
/**
 * Tasks with no REST endpoint (their PDF is made in the browser, AGENTS.md) that the chat runs
 * through the page's own runTask: written as endpoints for the chat only, not the API.
 */
const CHAT_ONLY: [ToolId, Endpoint][] = (
    [
        ['markdown', 'md-to-pdf', 'Markdown text', '# Notes\n\nSome **bold** text.'],
        ['text', 'text-to-pdf', 'text', 'Some plain text.'],
    ] as const
).map(([toolId, task, about, input]) => [
    toolId,
    {
        slug: 'to-pdf',
        task,
        summary: 'To PDF',
        description: `${TASKS[task].description}.`,
        input: 'text',
        inputAbout: about,
        options: noOptions,
        shape: () => ({}),
        example: { body: { input }, result: {} },
    },
]);
/** Inputs that are files, not text: the chat takes text files only. */
const FILE_INPUT = /\b(xlsx|xls|ods|spreadsheet file|binary file)\b/i;
const SECRET_KEY = /password|passphrase|secret|^key$|token|^pin$/i;
const SECRET = /password|passphrase|secret|private key|\btoken\b|\bpin\b|\bkey\b/i;

const asText = (v: unknown) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v));

/** A task takes text of its example's kind; URL, HTML and code tasks plain text too. */
function kindsOf(e: Endpoint): Set<Kind> {
    if (e.input === 'none') return new Set();
    const body = e.example.body as Record<string, unknown>;
    const kind = detect(asText(body.input ?? body.a)) ?? 'text';
    if (kind === 'xml') return new Set(['xml', 'html']); // <p><b>x</b></p> is XML too
    return new Set(['url', 'html', 'code'].includes(kind) ? [kind, 'text'] : [kind]);
}

function actionOf(toolId: ToolId, e: Endpoint, chatOnly = false): Action {
    const id = `${toolId}/${e.slug}`;
    const schema = (z.toJSONSchema(e.options, { unrepresentable: 'any' }).properties ??
        {}) as Record<string, SchemaOption>;
    // What a caller must give: required on input, with no default to fall back on
    const needed = (z.toJSONSchema(e.options, { unrepresentable: 'any', io: 'input' }).required ??
        []) as string[];
    const properties = Object.fromEntries(
        Object.entries(schema).flatMap(([k, o]) => {
            const p = paramOf(k, o);
            return p ? [[k, p]] : [];
        }),
    );
    const toolName = TOOLS[toolId]?.name ?? toolId;
    return {
        name: TOOL_PREFIX + id,
        task: e.task,
        accept: '',
        // What MiniLM reads: the tool, the endpoint's own name and its description ("described")
        description: `${toolName}: ${e.summary}. ${e.description}`,
        label: `${toolName} · ${e.summary}`,
        parameters: { type: 'object', properties, required: [] },
        defaults: Object.fromEntries(
            Object.entries(schema).flatMap(([k, o]) => {
                const value = shownDefault(o);
                return value === undefined || !(k in properties) ? [] : [[k, value]];
            }),
        ),
        tool: {
            endpoint: e,
            toolId,
            kinds: kindsOf(e),
            schema,
            secretInput:
                e.input !== 'none' &&
                SECRET.test(`${e.inputAbout ?? ''} ${e.summary}`) &&
                !/key\s*(=|names?|order)|keys?\b.*json/i.test(e.inputAbout ?? ''),
            secretKeys: Object.entries(properties)
                .filter(
                    ([k, p]) =>
                        p.type === 'string' &&
                        !p.enum &&
                        (SECRET_KEY.test(k) ||
                            /password|passphrase|secret|private key/i.test(p.description)),
                )
                .map(([k]) => k),
            required: needed.filter((k) => k in properties),
            // A required setting the chat can't edit (a whole document, a map of directives) or
            // a file input (a spreadsheet) needs the page's own form
            pageOnly:
                PAGE_ONLY.has(id) ||
                needed.some((k) => !(k in properties) || schema[k]?.type === 'object') ||
                FILE_INPUT.test(e.inputAbout ?? ''),
            server: Boolean(e.example.live),
            asksText: chatOnly && e.input !== 'none',
        },
    };
}

let loading: Promise<readonly Action[]> | undefined;
const byName = new Map<string, Action>();

/** The tool actions, loaded once. */
export function loadToolActions(): Promise<readonly Action[]> {
    loading ??= import('@/features/api/endpoints').then(({ API_ENDPOINTS }) => {
        const actions = [
            ...Object.entries(API_ENDPOINTS).flatMap(([toolId, list]) =>
                (list ?? [])
                    .filter((e) => !e.example.live || LIVE_IN_CHAT.has(`${toolId}/${e.slug}`))
                    .map((e) => actionOf(toolId as ToolId, e)),
            ),
            ...CHAT_ONLY.map(([toolId, e]) => actionOf(toolId, e)),
        ];
        for (const [toolId, list] of Object.entries(CHAT_ENDPOINTS))
            for (const e of list ?? []) actions.push(actionOf(toolId as ToolId, e, true));
        for (const a of actions) byName.set(a.name, a);
        return actions;
    });
    loading.catch(() => (loading = undefined));
    return loading;
}

/** A loaded tool action by its stored name (undefined until loadToolActions has run). */
export const toolActionByName = (name: string) => byName.get(name);

/**
 * The tool actions a request can go to, from its input: two texts → compare tasks; one text →
 * tasks of its kind (and, when the text came from an earlier result rather than this message,
 * tasks that take no input too: "now generate a UUID"); none → tasks that take no input.
 */
export function toolPool(
    actions: readonly Action[],
    inputs: readonly string[],
    { inherited = false, anyKind = false } = {},
) {
    const kind = inputs.length ? detect(inputs[0]) : null;
    // Two texts: the compare tasks for their kind (two JSON documents → JSON compare), else all
    if (inputs.length >= 2) {
        const pairs = actions.filter(({ tool }) => tool!.endpoint.pair);
        const own = pairs.filter(({ tool }) => kind !== null && tool!.kinds.has(kind));
        return own.length ? own : pairs;
    }
    return actions.filter(({ tool }) => {
        const t = tool!;
        const takesNone = t.endpoint.input === 'none' || Boolean(t.endpoint.optionalInput);
        if (t.endpoint.pair) return false;
        // A web lookup named without its address ("when does my ssl cert expire"): the card asks
        if (kind === null) return takesNone || t.server || Boolean(t.asksText);
        const fits =
            t.endpoint.input !== 'none' && (anyKind || t.kinds.has(kind) || t.kinds.has('text'));
        // A guessed input may be part of the request ("what is 2+2*3"): every task stays, as measured
        return fits || ((inherited || anyKind) && takesNone);
    });
}
