const WORDS = (
    'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore ' +
    'magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo ' +
    'consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint ' +
    'occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum'
).split(' ');
const OPENING = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit';

export type LoremOptions = {
    unit: string;
    count: number;
    format: string;
    start: boolean;
    seed: number;
};

function random(seed: number) {
    let state = Math.floor(seed) >>> 0 || 1;
    return () => {
        state ^= state << 13;
        state ^= state >>> 17;
        state ^= state << 5;
        return (state >>> 0) / 4294967296;
    };
}

export function lorem({ unit, count, format, start, seed }: LoremOptions) {
    const next = random(seed + 1);
    const word = () => WORDS[Math.floor(next() * WORDS.length)] as string;
    const words = (size: number) => Array.from({ length: size }, word);
    const sentence = () => {
        const body = words(6 + Math.floor(next() * 9)).join(' ');
        return `${body.charAt(0).toUpperCase()}${body.slice(1)}.`;
    };
    const sentences = (size: number) => Array.from({ length: size }, sentence);
    const total = Math.max(1, Math.min(2000, Math.round(count) || 1));
    const first = (items: string[], opening: string) =>
        start && items.length ? [opening, ...items.slice(1)] : items;
    if (unit === 'words') {
        const list = words(total);
        const opening = start ? OPENING.toLowerCase().replace(',', '').split(' ') : [];
        const text = [...opening, ...list].slice(0, total).join(' ');
        return wrap([`${text.charAt(0).toUpperCase()}${text.slice(1)}.`], format, 'p');
    }
    if (unit === 'sentences')
        return wrap([first(sentences(total), `${OPENING}.`).join(' ')], format, 'p');
    if (unit === 'list') return wrap(first(sentences(total), `${OPENING}.`), format, 'li');
    const paragraphs = Array.from({ length: total }, () =>
        sentences(3 + Math.floor(next() * 4)).join(' '),
    );
    return wrap(
        start && paragraphs[0]
            ? [`${OPENING}. ${paragraphs[0]}`, ...paragraphs.slice(1)]
            : paragraphs,
        format,
        'p',
    );
}

function wrap(blocks: string[], format: string, tag: 'p' | 'li') {
    if (format === 'html')
        return tag === 'li'
            ? ['<ul>', ...blocks.map((block) => `  <li>${block}</li>`), '</ul>']
            : blocks.map((block) => `<p>${block}</p>`);
    if (tag === 'li') return blocks.map((block) => (format === 'markdown' ? `- ${block}` : block));
    return blocks.flatMap((block, at) => (at ? ['', block] : [block]));
}

const base: LoremOptions = { unit: 'paragraphs', count: 3, format: 'plain', start: true, seed: 0 };
console.assert(lorem(base)[0]?.startsWith('Lorem ipsum dolor sit amet'), 'starts with lorem ipsum');
console.assert(
    lorem({ ...base, unit: 'words', count: 5 })[0] === 'Lorem ipsum dolor sit amet.',
    'five words',
);
console.assert(lorem({ ...base, format: 'html' })[0]?.startsWith('<p>'), 'html paragraphs');
console.assert(lorem({ ...base, unit: 'list', format: 'markdown' }).length === 3, 'markdown list');
console.assert(
    lorem({ ...base, start: false, seed: 4 }).join() !==
        lorem({ ...base, start: false, seed: 5 }).join(),
    'seed changes the text',
);
