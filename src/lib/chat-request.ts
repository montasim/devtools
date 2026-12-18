export type ChatRequest = { ask: string; text: string };

export function splitRequest(message: string): ChatRequest {
    const [first = '', ...rest] = message.replace(/\r/g, '').split('\n');
    const below = rest.join('\n').trim();
    if (below) return { ask: first.replace(/:\s*$/, '').trim(), text: below };
    const colon = first.indexOf(':');
    if (colon > 0 && first.slice(colon + 1).trim())
        return { ask: first.slice(0, colon).trim(), text: first.slice(colon + 1).trim() };
    const quoted = first.match(/["“]([^"”]+)["”]/);
    if (quoted?.[1]?.trim())
        return {
            ask: first.replace(quoted[0], ' ').replace(/\s+/g, ' ').trim(),
            text: quoted[1].trim(),
        };
    return { ask: first.trim(), text: '' };
}

console.assert(
    splitRequest('Sort lines on this text:\nb\na').text === 'b\na' &&
        splitRequest('Sort lines on this text:\nb\na').ask === 'Sort lines on this text',
    'text below the first line is the input',
);
console.assert(
    splitRequest('Uppercase: hello there').text === 'hello there',
    'text after a colon is the input',
);
console.assert(splitRequest('Make a password').text === '', 'a request alone has no input');
console.assert(
    splitRequest('make this text to uppercase "hello there"').text === 'hello there' &&
        splitRequest('make this text to uppercase "hello there"').ask ===
            'make this text to uppercase',
    'text in double quotes is the input',
);

export function requestValues(toolId: string, ask: string, languages: string[]) {
    if (toolId !== 'translator') return {};
    const named = (before: string) =>
        languages.find((name) => new RegExp(`\\b(?:${before})\\s+${name}\\b`, 'i').test(ask));
    const from = named('from');
    const to = named('to|into|in');
    return { ...(from ? { from } : {}), ...(to ? { to } : {}) };
}

console.assert(
    requestValues('translator', 'Translate this from German to French', ['French', 'German']).to ===
        'French' &&
        requestValues('translator', 'Translate this from German to French', ['French', 'German'])
            .from === 'German' &&
        Object.keys(requestValues('sort-lines', 'sort to French', ['French'])).length === 0,
    'a translation request names its languages',
);
