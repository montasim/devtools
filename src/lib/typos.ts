export function typos(a: string, b: string) {
    const rows = Array.from({ length: a.length + 1 }, (_, i) =>
        Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)),
    );
    for (let i = 1; i <= a.length; i += 1)
        for (let j = 1; j <= b.length; j += 1) {
            const swapped = i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1];
            rows[i][j] = Math.min(
                rows[i - 1][j] + 1,
                rows[i][j - 1] + 1,
                rows[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
                swapped ? rows[i - 2][j - 2] + 1 : Infinity,
            );
        }
    return rows[a.length][b.length];
}

const slips = (word: string) => (word.length < 4 ? 0 : word.length < 8 ? 1 : 2);

export function nearest(word: string, words: Iterable<string>) {
    let best = '';
    let least = slips(word) + 1;
    if (least < 2) return best;
    for (const other of words) {
        if (other.length < 4 || Math.abs(other.length - word.length) >= least) continue;
        if (other[0] !== word[0] && other[0] !== word[1]) continue;
        const count = typos(word, other);
        if (count >= least) continue;
        best = other;
        least = count;
    }
    return best;
}

console.assert(
    nearest('jsno', ['css', 'json']) === 'json' &&
        nearest('passwrod', ['passport', 'password']) === 'password' &&
        nearest('cat', ['cart']) === '' &&
        nearest('hello', ['cello']) === '',
    'a mistyped word is read as the closest one that starts the same way',
);
