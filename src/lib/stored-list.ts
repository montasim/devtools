const MAX = 50;

export function parseList(text: string | null, fallback: string[] = []): string[] {
    if (text === null) return fallback;
    try {
        const data: unknown = JSON.parse(text);
        if (!Array.isArray(data)) return fallback;
        return [...new Set(data.filter((id): id is string => typeof id === 'string'))].slice(
            0,
            MAX,
        );
    } catch {
        return fallback;
    }
}

console.assert(parseList('["a","a",3,"b"]').join() === 'a,b', 'lists keep unique ids');
console.assert(parseList('{"a":1}').length === 0, 'lists ignore bad data');
console.assert(parseList(null, ['x']).join() === 'x', 'an unset list uses its default');
