const TRIED = 20;
const ALMOST = 0.99;
const LOOKED_AT = 20_000;
const LONGEST = 200;
const PLAIN_LETTERS: Record<string, string> = {
    ø: 'o',
    ł: 'l',
    đ: 'd',
    ð: 'd',
    ß: 'ss',
    æ: 'ae',
    œ: 'oe',
    þ: 'th',
    ı: 'i',
};

export type NameMatch = { at: number; score: number };

const plainName = (text: string) =>
    text
        .normalize('NFKD')
        .replace(/\p{M}+/gu, (marks) => marks.replace(/[\u0300-\u036f]+/g, ''))
        .normalize('NFC')
        .toLowerCase()
        .replace(/[øłđðßæœþı]/g, (letter) => PLAIN_LETTERS[letter] ?? letter)
        .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')
        .trim()
        .slice(0, LONGEST);

const inOrder = (name: string) => name.split(' ').sort().join(' ');

function pairsOf(name: string) {
    const letters = [' ', ...name, ' '];
    return new Set(letters.slice(1).map((letter, at) => `${letters[at]}${letter}`));
}

function editShare(one: string, other: string) {
    const a = [...one];
    const b = [...other];
    let last = Array.from({ length: b.length + 1 }, (_, at) => at);
    for (let row = 1; row <= a.length; row++) {
        const next = [row];
        for (let at = 1; at <= b.length; at++)
            next.push(
                Math.min(
                    (next[at - 1] ?? 0) + 1,
                    (last[at] ?? 0) + 1,
                    (last[at - 1] ?? 0) + Number(a[row - 1] !== b[at - 1]),
                ),
            );
        last = next;
    }
    return 1 - (last[b.length] ?? 0) / Math.max(1, a.length, b.length);
}

export function nameFinder(names: string[]) {
    const plain = names.map(plainName);
    const pairs = plain.map((name) => pairsOf(inOrder(name)));
    const index = new Map<string, number[]>();
    pairs.forEach((set, at) => {
        if (!plain[at]) return;
        for (const pair of set) {
            const list = index.get(pair);
            if (list) list.push(at);
            else index.set(pair, [at]);
        }
    });
    const shares = new Float64Array(plain.length);
    const closest = (wanted: Set<string>) => {
        const lists = [...wanted]
            .flatMap((pair) => {
                const list = index.get(pair);
                return list ? [list] : [];
            })
            .sort((a, b) => a.length - b.length);
        const seen: number[] = [];
        let looked = 0;
        for (const list of lists) {
            if (looked && looked + list.length > LOOKED_AT) break;
            looked += list.length;
            const worth = 1 + Math.log(plain.length / list.length);
            for (const at of list) {
                if (!shares[at]) seen.push(at);
                shares[at] = (shares[at] ?? 0) + worth;
            }
        }
        const near: { at: number; share: number }[] = [];
        for (const at of seen) {
            const share = (shares[at] ?? 0) / (wanted.size + (pairs[at]?.size ?? 0));
            shares[at] = 0;
            if (near.length === TRIED && share <= (near.at(-1)?.share ?? 0)) continue;
            const place = near.findIndex((one) => one.share < share);
            near.splice(place < 0 ? near.length : place, 0, { at, share });
            if (near.length > TRIED) near.pop();
        }
        return near.map(({ at }) => at);
    };
    const search = (name: string): NameMatch | undefined => {
        const sorted = inOrder(name);
        const wanted = pairsOf(sorted);
        let best: (NameMatch & { edits: number }) | undefined;
        for (const at of closest(wanted)) {
            const other = plain[at] ?? '';
            if (other === name) return { at, score: 1 };
            const reordered = inOrder(other);
            const both = [...wanted].filter((pair) => pairs[at]?.has(pair)).length;
            const score = (2 * both) / (wanted.size + (pairs[at]?.size ?? 0));
            const edits = Math.max(editShare(name, other), editShare(sorted, reordered));
            const full = reordered === sorted ? 1 : Math.min(ALMOST, Math.max(score, edits));
            if (!best || full > best.score || (full === best.score && edits > best.edits))
                best = { at, score: full, edits };
        }
        return best && { at: best.at, score: best.score };
    };
    const known = new Map<string, NameMatch | undefined>();
    return (typed: string) => {
        const name = plainName(typed);
        if (!name) return undefined;
        if (!known.has(name)) known.set(name, search(name));
        return known.get(name);
    };
}

const find = nameFinder(['Acme Ltd', 'José Núñez', 'Smith, John', '', 'কমলা']);
console.assert(
    find('jose nunez')?.score === 1 &&
        find('John Smith')?.score === 1 &&
        find('John Smith')?.at === 2 &&
        find('Acme Limited')?.at === 0 &&
        find('') === undefined &&
        (find('কমল')?.score ?? 1) < 1,
    'names match without accents, order or punctuation, and vowel signs still count',
);
