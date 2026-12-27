export function moved<Item>(list: Item[], from: number, to: number) {
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    return next;
}

console.assert(moved(['a', 'b', 'c'], 2, 0).join('') === 'cab', 'an item moves to its new place');
