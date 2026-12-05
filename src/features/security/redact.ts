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

export function redactText(input: string) {
    let count = 0;
    const mask = () => {
        count++;
        return MASK;
    };
    const output = input
        .replace(SECRET_HEADER, (match: string, prefix: string) =>
            match.slice(prefix.length) === MASK ? match : prefix + mask(),
        )
        .replace(URI_CREDENTIALS, (_match: string, scheme: string) => scheme + mask() + '@')
        .replace(NAMED_SECRET, (match: string, prefix: string) => {
            const value = match.slice(prefix.length);
            if (value === MASK || value === '"' + MASK + '"' || value === "'" + MASK + "'")
                return match;
            const quote = /^["']/.test(value) ? value[0] : '';
            return prefix + quote + mask() + quote;
        })
        .replace(CREDENTIAL, mask)
        .replace(EMAIL, mask);
    return { output, count };
}
