export type ChatRequest = { ask: string; text: string };

export const withoutBlankEdges = (text: string) =>
    text.trimEnd().includes('\n') ? text.replace(/^(?:[ \t]*\n)+/, '').trimEnd() : text.trim();

export function splitRequest(message: string): ChatRequest {
    const [first = '', ...rest] = withoutBlankEdges(message.replace(/\r/g, '')).split('\n');
    const below = rest
        .join('\n')
        .replace(/^(?:[ \t]*\n)+/, '')
        .trimEnd();
    if (below) return { ask: first.replace(/:\s*$/, '').trim(), text: below };
    const colon = first.search(/:(?:\s|$)/);
    const quoted = first.match(/(?<=\S\s*)["“]([^"”]+)["”]/);
    const quoteFirst = quoted?.index !== undefined && (colon < 0 || quoted.index < colon);
    const after = first.slice(colon + 1).trim();
    if (colon > 0 && !quoteFirst && after)
        return {
            ask: first.slice(0, colon).trim(),
            text: after.match(/^["“]([^"”]+)["”]$/)?.[1] ?? after,
        };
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
console.assert(
    splitRequest('count characters for x: "Hello 👋🏽"').text === 'Hello 👋🏽' &&
        splitRequest('Quote: "a" and "b"').text === '"a" and "b"',
    'quotes around the whole input after a colon are not part of it',
);
console.assert(splitRequest('Make a password').text === '', 'a request alone has no input');
console.assert(
    splitRequest('Extract URLs "See https://a.io, then b: c"').text ===
        'See https://a.io, then b: c' &&
        splitRequest('Extract URLs: see https://a.io now').text === 'see https://a.io now',
    'a colon inside a URL or inside quotes does not split the request',
);
console.assert(
    splitRequest('make this text to uppercase "hello there"').text === 'hello there' &&
        splitRequest('make this text to uppercase "hello there"').ask ===
            'make this text to uppercase',
    'text in double quotes is the input',
);

const YAML_KEY = /^[\w.-]+:\s*\n(?:\s+\S|- )/;

const POINTS_AT_TEXT =
    /^(?!(?:i|we|you|he|she|it|they)\b)(?:\S+ ){1,3}(?:this|these|this text|the following)$/i;

export function messageRequest(
    message: string,
    chosen?: string,
    readsSettings: (ask: string) => boolean = () => true,
): ChatRequest {
    const split = splitRequest(message);
    const all = withoutBlankEdges(message);
    const oneLine = !all.includes('\n');
    if (chosen && YAML_KEY.test(all) && !readsSettings(split.ask)) return { ask: all, text: all };
    if (
        chosen &&
        oneLine &&
        split.text &&
        !POINTS_AT_TEXT.test(split.ask) &&
        !readsSettings(split.ask)
    )
        return { ask: all, text: all };
    const pasted = chosen && !oneLine && !/:\s*$/.test(all.split('\n')[0] ?? '');
    return chosen && (pasted || !split.text) && all ? { ask: all, text: all } : split;
}

console.assert(
    messageRequest('hello world', 'uppercase').text === 'hello world' &&
        messageRequest('hello world').text === '' &&
        messageRequest('to French: hi', 'translator').text === 'hi' &&
        messageRequest('a b\nc d', 'camel-case').text === 'a b\nc d' &&
        messageRequest('with 4 words:\nc d', 'camel-case').text === 'c d' &&
        messageRequest('The report: is long', 'x', () => false).text === 'The report: is long' &&
        messageRequest('I love this: cake', 'x', () => false).text === 'I love this: cake' &&
        messageRequest('shout this: hello there', 'x', () => false).text === 'hello there',
    'with a chosen tool, a message without a request is all input',
);
console.assert(
    messageRequest('services:\n  web:\n    image: a', 'x', () => false).text ===
        'services:\n  web:\n    image: a' &&
        messageRequest('\n  a: 1\n  b: 2\n', 'x').text === '  a: 1\n  b: 2' &&
        splitRequest('Check this:\n\n  a: 1\n  b: 2').text === '  a: 1\n  b: 2',
    'pasted YAML keeps its first line and its spaces',
);

export const tookTime = (ms: number) =>
    ms < 1000 ? `${Math.max(1, Math.round(ms))} ms` : `${(ms / 1000).toFixed(1)} s`;

console.assert(
    tookTime(0.2) === '1 ms' && tookTime(420) === '420 ms' && tookTime(4210) === '4.2 s',
    'times under a second read in milliseconds',
);

export function sentMessages(
    threads: Record<string, { text: string; at?: number }[]>,
    hidden: string[],
) {
    const texts = Object.entries(threads)
        .filter(([chat]) => !hidden.includes(chat))
        .flatMap(([, messages]) => messages)
        .filter((message) => message.text.trim())
        .sort((a, b) => (a.at ?? 0) - (b.at ?? 0))
        .map((message) => message.text);
    return texts.filter((text, index) => text !== texts[index - 1]);
}

console.assert(
    sentMessages(
        {
            a: [
                { text: 'first', at: 1 },
                { text: 'third', at: 3 },
            ],
            b: [
                { text: 'second', at: 2 },
                { text: 'third', at: 4 },
            ],
            gone: [{ text: 'hidden', at: 5 }],
        },
        ['gone'],
    ).join() === 'first,second,third',
    'sent messages come oldest first, without hidden chats or a repeat in a row',
);
