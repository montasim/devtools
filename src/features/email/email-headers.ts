import { redactText } from '@/features/security/redact';

export const MAX_EMAIL_HEADERS = 200_000;

export interface EmailHeader {
    name: string;
    value: string;
}

/** RFC-style field names and folded continuation lines. Ignore the message body. */
export function readEmailHeaders(input: string): EmailHeader[] {
    const start = input.replace(/^\uFEFF/, '').replace(/^(?:[ \t]*\r?\n)+/, '');
    const block = start.split(/\r?\n[ \t]*\r?\n/, 1)[0];
    const fields: EmailHeader[] = [];
    for (const line of block.split(/\r?\n/)) {
        if (/^[ \t]/.test(line) && fields.length) {
            fields[fields.length - 1].value += ' ' + line.trim();
        } else {
            const field = /^([!-9;-~]+):[ \t]*(.*)$/.exec(line);
            if (field) fields.push({ name: field[1], value: field[2].trim() });
        }
    }
    return fields;
}

type AuthMethod = 'spf' | 'dkim' | 'dmarc' | 'arc';
const STATES = new Set([
    'pass',
    'fail',
    'softfail',
    'neutral',
    'none',
    'temperror',
    'permerror',
    'policy',
    'hardfail',
    'bestguesspass',
]);

const host = (value = '') => {
    const token = value.replace(/^\[|\]$/g, '');
    if (token.length > 253 || !/^[a-z\d._:-]+$/i.test(token)) return null;
    return redactText(token).count ? null : token;
};

const date = (value?: string) => {
    const time = value && /[a-z]{3}/i.test(value) ? Date.parse(value) : NaN;
    return Number.isFinite(time) ? time : null;
};

function fieldsOutsideComments(value: string) {
    const fields: string[] = [];
    let part = '';
    let depth = 0;
    let quoted = false;
    let escaped = false;
    for (const char of value) {
        if (escaped) {
            if (!depth) part += char;
            escaped = false;
            continue;
        }
        if (char === '\\' && (quoted || depth)) {
            escaped = true;
            continue;
        }
        if (!quoted && char === '(') {
            if (!depth) part += ' ';
            depth++;
        } else if (!quoted && char === ')' && depth) {
            depth--;
        } else if (!depth && char === '"') {
            quoted = !quoted;
            part += char;
        } else if (!depth && !quoted && char === ';') {
            fields.push(part.trim());
            part = '';
        } else if (!depth) {
            part += char;
        }
    }
    fields.push(part.trim());
    return fields;
}

function delivery(value: string) {
    const [clauses, ...dates] = fieldsOutsideComments(value);
    const from = /(?:^|\s)from\s+(\S+)/i.exec(clauses)?.[1];
    const by = /(?:^|\s)by\s+(\S+)/i.exec(clauses)?.[1];
    const protocol = /(?:^|\s)with\s+([a-z\d-]+)/i.exec(clauses)?.[1];
    const bracketIp = /\[(?:IPv6:)?((?:\d{1,3}\.){3}\d{1,3}|[a-f\d]*:[a-f\d:.]+)\]/i.exec(
        value,
    )?.[1];
    return {
        from: host(from),
        by: host(by),
        protocol: host(protocol),
        ip: host(bracketIp),
        time: date(dates.at(-1)),
    };
}

interface AuthResult {
    method: AuthMethod;
    result: string;
    server: string | null;
    source: string;
}

function authentication({ name, value }: EmailHeader): AuthResult[] {
    const key = name.toLowerCase();
    const result = (method: AuthMethod, status: string, server: string | null) => ({
        method,
        result: STATES.has(status.toLowerCase()) ? status.toLowerCase() : 'other',
        server,
        source: name,
    });
    if (key === 'received-spf') {
        const status = /^[a-z]+/i.exec(value)?.[0];
        return status ? [result('spf', status, null)] : [];
    }
    if (key !== 'authentication-results' && key !== 'arc-authentication-results') return [];
    const parts = fieldsOutsideComments(value);
    if (key === 'arc-authentication-results' && /^i\s*=/i.test(parts[0])) parts.shift();
    const server = host(parts.shift()?.split(/\s/, 1)[0]);
    return parts.flatMap((part) => {
        const match = /^(spf|dkim|dmarc|arc)(?:\/\d+)?\s*=\s*([a-z\d_-]+)/i.exec(part);
        return match ? [result(match[1].toLowerCase() as AuthMethod, match[2], server)] : [];
    });
}

/** Derived diagnostics only. Raw headers, message addresses, signatures and the body are never part of the report. */
export function analyzeEmailHeaders(input: string) {
    if (input.length > MAX_EMAIL_HEADERS)
        throw new Error('Use at most 200,000 characters of headers.');
    const headers = readEmailHeaders(input);
    const sent = date(headers.find(({ name }) => name.toLowerCase() === 'date')?.value);
    let previous = sent;
    const hops = headers
        .filter(({ name }) => name.toLowerCase() === 'received')
        .reverse()
        .map(({ value }, index) => {
            const { time, ...hop } = delivery(value);
            const delayMs = time !== null && previous !== null ? time - previous : null;
            previous = time;
            return {
                index: index + 1,
                ...hop,
                time: time !== null ? new Date(time).toISOString() : null,
                delayMs,
            };
        });
    const auth = headers.flatMap(authentication);
    const first = hops.find((hop) => hop.time)?.time;
    const last = hops.findLast((hop) => hop.time)?.time;
    const start = sent ?? (first ? Date.parse(first) : null);
    const totalDelayMs = last && start !== null ? Date.parse(last) - start : null;
    return { headerCount: headers.length, hops, auth, totalDelayMs };
}

export type EmailHeaderReport = ReturnType<typeof analyzeEmailHeaders>;
