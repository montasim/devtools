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

export function messageRequest(message: string, chosen?: string): ChatRequest {
    const split = splitRequest(message);
    return chosen && !split.text && message.trim()
        ? { ask: message.trim(), text: message.trim() }
        : split;
}

console.assert(
    messageRequest('hello world', 'uppercase').text === 'hello world' &&
        messageRequest('hello world').text === '' &&
        messageRequest('to French: hi', 'translator').text === 'hi',
    'with a chosen tool, a message without a request is all input',
);

export const tookTime = (ms: number) =>
    ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`;

console.assert(
    tookTime(0.2) === '1 ms' && tookTime(420) === '420 ms' && tookTime(4210) === '4.2 s',
    'times under a second read in milliseconds',
);
