import { escapeRegex } from '@/features/utilities/regex';

const MASK = '[REDACTED]';

/** Common credential formats plus values in named fields. Keep delimiters and JSON quotes. */
const NAMED_SECRET =
    /(\b(?:password|passwd|pwd|secret|client[_-]?secret|api[_-]?key|(?:access[_-]?|refresh[_-]?|auth[_-]?)token|authorization|cookie|set-cookie)["']?[ \t]*[:=][ \t]*)(?:"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|(?:Bearer|Basic)[ \t]+[^\s,;}]+|[^\s,;}&]+)/gi;

const CREDENTIAL =
    /-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?(?:-----END [A-Z0-9 ]*PRIVATE KEY-----|$)|\b(?:Bearer|Basic)[ \t]+[A-Za-z0-9._~+\/=-]+|\b(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{20,}|(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{12,}|sk-(?:proj-)?[A-Za-z0-9_-]{20,}|xox[baprs]-[A-Za-z0-9-]{10,}|(?:AKIA|ASIA)[A-Z0-9]{16}|eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]*)\b/g;

const SECRET_HEADER =
    /^([ \t]*(?:authorization|proxy-authorization|cookie|set-cookie|x-api-key)[ \t]*:[ \t]*)[^\r\n]+/gim;
const URI_CREDENTIALS = /(\b[a-z][a-z0-9+.-]*:\/\/)[^/\s@]+:[^/\s@]+@/gi;

const EMAIL = /\b[A-Z0-9.!#$%&'*+/=?^_\x60{|}~-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;

export const REDACTION_STYLES = [
    { value: 'mask', label: 'Mask' },
    { value: 'placeholder', label: 'Placeholders' },
] as const;

export type RedactionStyle = (typeof REDACTION_STYLES)[number]['value'];
export interface RedactionOptions {
    style?: RedactionStyle;
    personalData?: boolean;
    names?: string[];
}

const PLACEHOLDER = /<REDACTED_\d+>/g;
const CARD = /(?<!\d)(?:\d[ -]?){12,18}\d(?!\d)/g;
const PHONE = /(?<![\p{L}\d])(?:\+\d{1,3}[ .-])?(?:\(\d{3}\)|\d{3})[ .-]\d{3}[ .-]\d{4}(?!\d)/gu;

function validCard(value: string) {
    const digits = value.replace(/\D/g, '');
    if (new Set(digits).size < 2) return false;
    let sum = 0;
    for (let i = digits.length - 1; i >= 0; i--) {
        const digit = Number(digits[i]);
        const weighted = (digits.length - i) % 2 === 0 ? digit * 2 : digit;
        sum += weighted > 9 ? weighted - 9 : weighted;
    }
    return sum % 10 === 0;
}

export function restoreRedacted(text: string, originals: ReadonlyMap<string, string>) {
    return text.replace(PLACEHOLDER, (token) => originals.get(token) ?? token);
}

export function redactText(
    input: string,
    { style = 'mask', personalData = false, names = [] }: RedactionOptions = {},
) {
    let count = 0;
    let next = 1;
    const labels = new Map<string, string>();
    const originals = new Map<string, string>();
    const reserved =
        style === 'placeholder' ? new Set(input.match(PLACEHOLDER)) : new Set<string>();
    const mask = (value: string) => {
        count++;
        if (style === 'mask') return MASK;
        const known = labels.get(value);
        if (known) return known;
        let token: string;
        do {
            token = '<REDACTED_' + next++ + '>';
        } while (reserved.has(token));
        labels.set(value, token);
        originals.set(token, value);
        return token;
    };
    let output = input
        .replace(SECRET_HEADER, (match: string, prefix: string) =>
            match.slice(prefix.length) === MASK ? match : prefix + mask(match.slice(prefix.length)),
        )
        .replace(
            URI_CREDENTIALS,
            (match: string, scheme: string) => scheme + mask(match.slice(scheme.length, -1)) + '@',
        )
        .replace(NAMED_SECRET, (match: string, prefix: string) => {
            const value = match.slice(prefix.length);
            const quote = /^["']/.test(value) ? value[0] : '';
            const content = quote ? value.slice(1, value.endsWith(quote) ? -1 : undefined) : value;
            if (content === MASK || /^<REDACTED_\d+>$/.test(content)) return match;
            return prefix + quote + mask(content) + quote;
        })
        .replace(CREDENTIAL, mask)
        .replace(EMAIL, mask);
    if (personalData)
        output = output
            .replace(CARD, (value) => (validCard(value) ? mask(value) : value))
            .replace(PHONE, mask);
    const namesToMask = [...new Set(names.map((name) => name.trim()).filter(Boolean))]
        .sort((a, b) => b.length - a.length)
        .map((name) => name.split(/\s+/).map(escapeRegex).join('[ \\t]+'));
    if (namesToMask.length) {
        const pattern =
            '\\[REDACTED\\]|<REDACTED_\\d+>|(?<![\\p{L}\\p{M}\\p{N}_])(' +
            namesToMask.join('|') +
            ')(?![\\p{L}\\p{M}\\p{N}_])';
        output = output.replace(new RegExp(pattern, 'giu'), (match, name: string | undefined) =>
            name ? mask(match) : match,
        );
    }
    return { output, count, originals };
}
