/**
 * Reading a model's reply as function calls and scoring it against a test's answers.
 * No app imports here, so scripts/check-model-bench.mjs can run it in Node.
 */
import type { Action } from '@/features/ai/file-commands/actions';

export type Args = Record<string, unknown>;
export interface Call {
    name: string;
    args: Args;
}
/** How each model family writes calls. */
export type Format = 'qwen' | 'lfm' | 'gemma';

export interface Test {
    id: number;
    kind: 'single' | 'none' | 'chain';
    style: string;
    values: boolean;
    text: string;
    /** Every acceptable answer: calls in order ([] = no call). */
    answers: Call[][];
}

// ── Parsing

/** A pythonic or JSON-ish value: "x", 'x', 12, -1.5, True/False/None, true/false/null. */
function readValue(s: string, i: number): [unknown, number] {
    const q = s[i];
    if (q === '"' || q === "'") {
        let out = '';
        let k = i + 1;
        for (; k < s.length && s[k] !== q; k++) out += s[k] === '\\' ? s[++k] : s[k];
        return [out, k + 1];
    }
    const m = /^[^,)\]}]*/.exec(s.slice(i))![0];
    const raw = m.trim();
    const words: Record<string, unknown> = {
        True: true,
        False: false,
        None: null,
        true: true,
        false: false,
        null: null,
    };
    if (raw in words) return [words[raw], i + m.length];
    const n = Number(raw);
    return [raw !== '' && Number.isFinite(n) ? n : raw, i + m.length];
}

/** `[a(x="1", y=2), b()]` → calls; throws when it isn't that shape. */
export function parsePythonic(text: string): Call[] {
    const s = text.trim().replace(/^\[/, '').replace(/\]$/, '');
    const calls: Call[] = [];
    let i = 0;
    const skip = () => {
        while (i < s.length && /[\s,]/.test(s[i])) i++;
    };
    skip();
    while (i < s.length) {
        const name = /^[\w.]+/.exec(s.slice(i))?.[0];
        if (!name || s[i + name.length] !== '(')
            throw new Error('Not a call: ' + s.slice(i, i + 30));
        i += name.length + 1;
        const args: Args = {};
        for (;;) {
            skip();
            if (s[i] === ')') {
                i++;
                break;
            }
            const key = /^\w+/.exec(s.slice(i))?.[0];
            if (!key || s[i + key.length] !== '=') throw new Error('Bad argument in ' + name);
            const [value, next] = readValue(s, i + key.length + 1);
            args[key] = value;
            i = next;
            if (i >= s.length) throw new Error('Unclosed call ' + name);
        }
        calls.push({ name, args });
        skip();
    }
    return calls;
}

/** FunctionGemma's `name{key:<escape>text<escape>,n:5}` body after `call:`. */
export function parseGemmaCall(body: string): Call {
    const open = body.indexOf('{');
    if (open < 0) throw new Error('No arguments: ' + body);
    const name = body.slice(0, open).trim();
    const s = body.slice(open + 1).replace(/\}\s*$/, '');
    const args: Args = {};
    let i = 0;
    while (i < s.length) {
        const colon = s.indexOf(':', i);
        if (colon < 0) break;
        const key = s
            .slice(i, colon)
            .replace(/^[\s,]+/, '')
            .trim();
        i = colon + 1;
        if (s.startsWith('<escape>', i)) {
            const end = s.indexOf('<escape>', i + 8);
            if (end < 0) throw new Error('Unclosed text in ' + name);
            args[key] = s.slice(i + 8, end);
            i = end + 8;
        } else {
            const [value, next] = readValue(s, i);
            args[key] = value;
            i = next;
        }
        while (i < s.length && /[\s,]/.test(s[i])) i++;
    }
    return { name, args };
}

const jsonCall = (o: { name?: unknown; arguments?: unknown; parameters?: unknown }): Call => {
    if (typeof o?.name !== 'string') throw new Error('No function name');
    const raw = o.arguments ?? o.parameters ?? {};
    const args = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return { name: o.name, args: args as Args };
};
const blocks = (text: string, open: string, close: string) =>
    text
        .split(open)
        .slice(1)
        .map((part) => part.split(close)[0].trim());

/** The calls in a reply: [] when it calls nothing, null when it tried and the call can't be read. */
export function parseCalls(text: string, format: Format): Call[] | null {
    try {
        if (format === 'qwen')
            return blocks(text, '<tool_call>', '</tool_call>').map((b) => jsonCall(JSON.parse(b)));
        if (format === 'gemma')
            return blocks(text, '<start_function_call>', '<end_function_call>').map((b) =>
                parseGemmaCall(b.replace(/^call:/, '')),
            );
        return blocks(text, '<|tool_call_start|>', '<|tool_call_end|>').flatMap((b) => {
            if (!b.startsWith('[{') && !b.startsWith('{')) return parsePythonic(b);
            const json = JSON.parse(b);
            return (Array.isArray(json) ? json : [json]).map(jsonCall);
        });
    } catch {
        return null;
    }
}

// ── Checking against the schema

const COLORS: Record<string, string> = {
    white: '#ffffff',
    black: '#000000',
    red: '#ff0000',
    green: '#008000',
    blue: '#0000ff',
    yellow: '#ffff00',
    orange: '#ffa500',
    gray: '#808080',
    grey: '#808080',
};
const squash = (v: string) =>
    v
        .trim()
        .toLowerCase()
        .replace(/\s*([,-])\s*/g, '$1');

/**
 * The arguments as the tool would take them (numeric text to numbers, enum case fixed), or the
 * reasons they don't fit the schema.
 */
export function validate(
    call: Call,
    actions: ReadonlyMap<string, Action>,
): { args: Args; errors: string[] } {
    const action = actions.get(call.name);
    if (!action) return { args: {}, errors: [`unknown function ${call.name}`] };
    const errors: string[] = [];
    const args: Args = {};
    if (!call.args || typeof call.args !== 'object' || Array.isArray(call.args))
        return { args, errors: ['arguments are not an object'] };
    for (const [key, raw] of Object.entries(call.args)) {
        const p = action.parameters.properties[key];
        if (!p) {
            errors.push(`unknown setting ${key}`);
            continue;
        }
        if (p.type === 'number') {
            const n = typeof raw === 'string' && raw.trim() !== '' ? Number(raw) : raw;
            if (typeof n !== 'number' || !Number.isFinite(n)) errors.push(`${key} is not a number`);
            else if (n < (p.minimum ?? -Infinity) || n > (p.maximum ?? Infinity))
                errors.push(`${key} ${n} is out of range`);
            else args[key] = n;
        } else if (typeof raw !== 'string' && typeof raw !== 'number') {
            errors.push(`${key} is not text`);
        } else if (p.enum) {
            const hit = p.enum.find((e) => e.toLowerCase() === String(raw).trim().toLowerCase());
            if (hit === undefined) errors.push(`${key} "${raw}" is not one of the choices`);
            else args[key] = hit;
        } else args[key] = String(raw);
    }
    return { args, errors };
}

const same = (a: unknown, b: unknown) => {
    if (typeof a === 'number' && typeof b === 'number') return Math.abs(a - b) < 1e-6;
    const norm = (v: unknown) => {
        const s = squash(String(v));
        return COLORS[s] ?? s;
    };
    return norm(a) === norm(b);
};

/** Expected settings all given; anything else given is the tool's default. */
function argsMatch(got: Args, want: Args, action: Action) {
    for (const [key, value] of Object.entries(want)) {
        const given = key in got ? got[key] : action.defaults[key];
        if (!same(given, value)) return false;
    }
    return Object.entries(got).every(
        ([key, value]) => key in want || same(value, action.defaults[key]),
    );
}

export interface Score {
    calls: Call[] | null;
    /** Couldn't be read, or a call doesn't fit the schema. */
    invalid: boolean;
    errors: string[];
    action: boolean;
    settings: boolean;
}

export function score(
    test: Test,
    reply: string,
    format: Format,
    actions: ReadonlyMap<string, Action>,
): Score {
    const calls = parseCalls(reply, format);
    if (!calls)
        return {
            calls,
            invalid: true,
            errors: ['unreadable call'],
            action: false,
            settings: false,
        };
    const checked = calls.map((c) => validate(c, actions));
    const errors = checked.flatMap((c) => c.errors);
    const names = calls.map((c) => c.name).join(' → ');
    const sameNames = test.answers.filter((a) => a.map((c) => c.name).join(' → ') === names);
    const settings =
        errors.length === 0 &&
        sameNames.some((answer) =>
            answer.every((want, i) =>
                argsMatch(checked[i].args, want.args, actions.get(want.name)!),
            ),
        );
    return { calls, invalid: errors.length > 0, errors, action: sameNames.length > 0, settings };
}

/** Problems in the test set itself: answers naming unknown functions or settings out of the schema. */
export const checkTests = (tests: Test[], actions: ReadonlyMap<string, Action>) =>
    tests.flatMap((t) =>
        t.answers.flat().flatMap((c) => {
            const { errors } = validate(c, actions);
            return errors.map((e) => `#${t.id} ${t.text}: ${e}`);
        }),
    );
