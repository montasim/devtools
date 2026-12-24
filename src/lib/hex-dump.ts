export type Segment = { text: string; match: boolean };

export type HexRow = { label: string; hex: Segment[]; text: Segment[]; ascii: string };

const charOf = (byte: number) => (byte >= 0x20 && byte < 0x7f ? String.fromCharCode(byte) : '.');

function merge(parts: Segment[]) {
    return parts.reduce<Segment[]>((all, part) => {
        const last = all[all.length - 1];
        if (last && last.match === part.match) last.text += part.text;
        else all.push({ ...part });
        return all;
    }, []);
}

export function hexRows(bytes: number[], width: number, selected: [number, number]): HexRow[] {
    const rows: HexRow[] = [];
    const full = width * 3 - 1 + Math.ceil(width / 8) - 1;
    for (let start = 0; start < bytes.length; start += width) {
        const slice = bytes.slice(start, start + width);
        const inside = (i: number) => start + i >= selected[0] && start + i < selected[1];
        const used = slice.length * 3 - 1 + Math.ceil(slice.length / 8) - 1;
        rows.push({
            label: start.toString(16).toUpperCase().padStart(8, '0'),
            hex: merge([
                ...slice.flatMap((byte, i) => [
                    {
                        text: i === 0 ? '' : i % 8 === 0 ? '  ' : ' ',
                        match: i > 0 && inside(i) && inside(i - 1),
                    },
                    {
                        text: byte.toString(16).toUpperCase().padStart(2, '0'),
                        match: inside(i),
                    },
                ]),
                { text: ' '.repeat(full - used), match: false },
            ]),
            text: merge(slice.map((byte, i) => ({ text: charOf(byte), match: inside(i) }))),
            ascii: slice.map(charOf).join(''),
        });
    }
    return rows;
}

export function parseOffset(value: string) {
    const text = value.trim().toLowerCase();
    const offset = /^0x[0-9a-f]+$/.test(text)
        ? parseInt(text.slice(2), 16)
        : /^\d+$/.test(text)
          ? Number(text)
          : NaN;
    return Number.isSafeInteger(offset) ? offset : undefined;
}

const SAMPLE = [0x7f, 0x45, 0x4c, 0x46, 0, 0, 0, 0, 0, 0];
const joined = (parts: Segment[]) => parts.map((part) => part.text).join('');
console.assert(hexRows(SAMPLE, 8, [0, 0]).length === 2, '10 bytes at 8 per row is 2 rows');
console.assert(hexRows(SAMPLE, 16, [0, 0])[0]?.ascii === '.ELF......', 'printable bytes show');
console.assert(
    joined(hexRows(SAMPLE, 16, [1, 3])[0]?.hex.filter((part) => part.match) ?? []) === '45 4C',
    'selection spans its bytes',
);
console.assert(hexRows(SAMPLE, 8, [0, 0])[1]?.label === '00000008', 'offset labels');
console.assert(parseOffset('0x0010') === 16 && parseOffset('24') === 24, 'hex and decimal');
console.assert(parseOffset('zz') === undefined, 'bad offset');
