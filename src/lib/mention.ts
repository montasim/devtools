export type Mention = { start: number; query: string };

export function mentionAt(text: string, caret: number): Mention | null {
    const before = text.slice(0, caret);
    const start = before.lastIndexOf('@');
    if (start < 0 || (start > 0 && !/\s/.test(before[start - 1] ?? ''))) return null;
    const query = before.slice(start + 1);
    if (/\n|^\s/.test(query) || query.length > 60) return null;
    return { start, query };
}

export function withoutMention(text: string, mention: Mention, caret: number) {
    const head = text.slice(0, mention.start);
    const tail = text.slice(caret);
    if (!head.trim()) return tail.replace(/^ +/, '');
    return head.endsWith(' ') && tail.startsWith(' ') ? head + tail.slice(1) : head + tail;
}

console.assert(
    mentionAt('@json', 5)?.query === 'json' &&
        mentionAt('format @json fo', 15)?.query === 'json fo' &&
        mentionAt('@', 1)?.query === '' &&
        mentionAt('me@site.com', 11) === null &&
        mentionAt('write to me@site.com', 20) === null &&
        mentionAt('@ json', 6) === null &&
        mentionAt('@json\nmore', 10) === null,
    'an @ starts a mention only at the start or after a space, never inside an email',
);
console.assert(
    withoutMention('@json {"a":1}', { start: 0, query: 'json' }, 5) === '{"a":1}' &&
        withoutMention('sort @sor these', { start: 5, query: 'sor' }, 9) === 'sort these',
    'picking a tool removes the typed mention',
);
