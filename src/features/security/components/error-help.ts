export interface ErrorHelp {
    /** What went wrong, in plain words. */
    message: string;
    /** What to try next, when there is something to try. */
    hint?: string;
    /** The original text, kept for a bug report when it was replaced. */
    technical?: string;
}

/** Browser and runtime messages people should never have to read, with what they mean. */
const KNOWN: [RegExp, string, string?][] = [
    [
        /failed to fetch|networkerror|load failed|network request failed|err_internet|err_network/i,
        'Couldn’t reach the server.',
        'Check your internet connection, then try again.',
    ],
    [
        /\btimed out\b|etimedout|timeouterror/i,
        'The request took too long and was stopped.',
        'Try again. If it keeps happening, the server may be busy.',
    ],
    [
        /\b(?:http|status) ?429\b|too many requests|rate limit/i,
        'Too many requests in a short time.',
        'Wait a minute, then try again.',
    ],
    [
        /\b(?:http|status) ?50[0-4]\b|internal server error|bad gateway|service unavailable/i,
        'The server had a problem with this request.',
        'Try again in a moment.',
    ],
    [
        /out of memory|allocation failed|array buffer allocation|invalid array length|memory access out of bounds/i,
        'This ran out of memory.',
        'Try a smaller file, or close other tabs and try again.',
    ],
    [
        /quotaexceeded|exceeded the quota|storage is full/i,
        'Your browser’s storage for this site is full.',
        'Free space by removing AI models in Settings or deleting saved items, then try again.',
    ],
    [
        /unable to decode|decodeaudiodata|could not decode|no supported source|format.*not supported|unsupported (file|format|codec)|demuxer/i,
        'This file couldn’t be read.',
        'It may be damaged or in a format this browser can’t open. Try converting it first, or use another file.',
    ],
    [
        /notallowederror|permission denied|permission dismissed/i,
        'The browser didn’t give permission.',
        'Allow access in the browser’s address bar, then try again.',
    ],
    [
        /detached|cannot read propert|is not a function|undefined is not|null is not|typeerror|referenceerror|rangeerror/i,
        'Something went wrong inside the tool.',
        'Try again. If it happens again, send feedback with the details below.',
    ],
];

/** Plain words for an error message: the page's own messages pass through as they are. */
export function explainError(raw: string): ErrorHelp {
    const message = raw.trim();
    for (const [pattern, plain, hint] of KNOWN)
        if (pattern.test(message))
            return { message: plain, hint, technical: plain === message ? undefined : message };
    return { message };
}
