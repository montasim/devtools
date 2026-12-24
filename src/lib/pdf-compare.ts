export function comparePage(value: unknown, max: number) {
    const page = Math.round(Number(value));
    return Number.isFinite(page) ? Math.min(max, Math.max(1, page)) : 1;
}

console.assert(comparePage('12', 8) === 8 && comparePage('x', 8) === 1, 'page is clamped');
