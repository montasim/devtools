import { useEffect, useState } from 'react';

const STILL_MOVING = 300;
const known = new Map<string, { value: unknown; at: number }>();

export function sinceChange(
    last: { value: unknown; at: number } | undefined,
    value: unknown,
    now: number,
) {
    if (!last) return null;
    if (last.value !== value) return 0;
    return now - last.at < STILL_MOVING ? Math.round(now - last.at) : null;
}

console.assert(sinceChange(undefined, true, 5) === null, 'a first look is not a change');
console.assert(sinceChange({ value: false, at: 0 }, true, 900) === 0, 'a new value starts moving');
console.assert(sinceChange({ value: true, at: 100 }, true, 220) === 120, 'a move goes on');
console.assert(sinceChange({ value: true, at: 0 }, true, 900) === null, 'an old move is over');

const look = (id: string | undefined, value: unknown) =>
    id ? sinceChange(known.get(id), value, performance.now()) : null;

export function useRecentChange(id: string | undefined, value: unknown) {
    const [already] = useState(() => look(id, value));
    useEffect(() => {
        if (!id || known.get(id)?.value === value) return;
        known.set(id, { value, at: known.has(id) ? performance.now() : -Infinity });
    }, [id, value]);
    return already;
}
