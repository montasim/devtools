/**
 * The request and its input typed or pasted into one chat message, and a rule-based split back
 * into the two. Measures piece 1 of docs/ai-workspace-tools-plan.md: the bench's tests give the
 * input apart; a chat message doesn't.
 */
import { detect } from './detect';

export interface Mixed {
    /** How the message was put together. */
    shape: 'below' | 'above' | 'colon' | 'quoted' | 'appended';
    message: string;
    request: string;
    input: string;
}

const multiline = (input: string) => input.includes('\n');

/** The ways people write a request with its input: on lines below or above, after a colon, in quotes, or just after. */
export function mixedMessages(request: string, input: string): Mixed[] {
    const r = request.trim().replace(/[?.!]+$/, '');
    const out: Mixed[] = [
        { shape: 'below', message: `${request.trim()}\n\n${input}`, request, input },
        { shape: 'above', message: `${input}\n\n${request.trim()}`, request, input },
    ];
    if (!multiline(input))
        out.push(
            { shape: 'colon', message: `${r}: ${input}`, request, input },
            { shape: 'quoted', message: `${r} "${input}"`, request, input },
            { shape: 'appended', message: `${r} ${input}`, request, input },
        );
    return out;
}

/** Words a request is made of: mostly lower-case words, few symbols. */
function wordy(s: string) {
    const words = s.match(/[A-Za-z]{2,}/g) ?? [];
    const symbols = s.replace(/[A-Za-z\s]/g, '').length;
    return words.length >= 2 && symbols <= words.length && s.length <= 160;
}
/** A token that is data, not a word of the request. */
const DATA_TOKEN =
    /^(["'`[{(<#$@]|https?:|[\w.+-]+@\w|-?\d|[A-Z0-9_]{4,}$|[0-9a-f]{6,}$|.*[=;{}<>\\|/]|.*\.\w{2,}$|U\+)/;

const SETTING_VALUE =
    /^(-?\d[\d.,:x/-]*(px|em|rem|%|am|pm|ms|s|kb|mb|gb|t|z|[a-z]{0,3})?|#[0-9a-f]{3,8}|[\w.+-]+@[\w.-]+|[<>=^~]+\d.*)[?.!]?$/i;

/** Split a message into the request and its input (empty when none is found). */
export function splitMessage(message: string): { request: string; input: string } {
    const text = message.trim();
    const lines = text.split('\n');
    if (lines.length > 1) {
        // A request line first or last, the input the rest (a blank line between, or not)
        const first = { request: lines[0], input: lines.slice(1).join('\n') };
        const last = { request: lines.at(-1)!, input: lines.slice(0, -1).join('\n') };
        // The request points at its input ("decode this", "the text above")
        const points = /\b(this|these|that|it|my|above|below|following)\b/i;
        const score = (c: { request: string; input: string }) =>
            (wordy(c.request) ? 2 : 0) +
            (points.test(c.request) && !points.test(c.input) ? 1 : 0) +
            (detect(c.input.trim()) !== 'text' ? 1 : 0) -
            (wordy(c.input.trim()) && !c.input.includes('\n') ? 1 : 0);
        const pick = score(last) > score(first) ? last : first;
        return { request: pick.request.trim(), input: pick.input.trim() };
    }
    // One line: in quotes, after a colon, or the data-looking words at the end
    const quoted = /^(.*?)\s*["“'`](.+)["”'`]\s*$/.exec(text);
    if (quoted && wordy(quoted[1])) return { request: quoted[1], input: quoted[2] };
    const colon = /^([^:{[<"'`]{3,80}?):\s+(.+)$/.exec(text);
    if (colon && wordy(colon[1]) && !/^\/\//.test(colon[2]))
        return { request: colon[1], input: colon[2] };
    const tokens = text.split(/\s+/);
    // From the first token that opens data ({, [, <, a quote, a URL, a curl command) to the end
    let start = tokens.findIndex((t, i) => i > 1 && /^([[{<"'`]|https?:\/\/|curl$)/.test(t));
    if (start < 0) {
        start = tokens.length;
        while (start > 1 && DATA_TOKEN.test(tokens[start - 1])) start--;
    }
    const input = tokens.slice(start).join(' ');
    // A lone number, date, version, colour or address at the end is a setting ("with seed 7",
    // "after 2025-01-15"): the settings reader takes it
    if (!input || (start === tokens.length - 1 && SETTING_VALUE.test(input)))
        return { request: text, input: '' };
    return { request: tokens.slice(0, start).join(' '), input };
}

// Self-check
for (const [message, want] of [
    ['format this json\n\n{"a": 1}', '{"a": 1}'],
    ['{"a": 1}\n\nformat this json', '{"a": 1}'],
    ['decode this: eyJhbGciOi.eyJzdWIi.sig', 'eyJhbGciOi.eyJzdWIi.sig'],
    ['make it uppercase "hello world"', 'hello world'],
    ['base32 decode NBSWY3DP', 'NBSWY3DP'],
    ['what is a good name for a cat', ''],
    ['noise with seed 7', ''],
    ['add 6 months to 2025-08-31', ''],
    ['check my json syntax for errors {"list": [1, 2,]}', '{"list": [1, 2,]}'],
] as const)
    console.assert(splitMessage(message).input === want, 'splitMessage', message);
