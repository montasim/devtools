export type TextMark = [start: number, end: number];
export type MarkedPart = { text: string; mark?: number };

export function markedLines(lines: string[], marks: TextMark[]): MarkedPart[][] {
    let start = 0;
    let first = 0;
    return lines.map((line) => {
        const end = start + line.length;
        while (first < marks.length && (marks[first]?.[1] ?? 0) <= start) first += 1;
        const parts: MarkedPart[] = [];
        let at = start;
        for (let index = first; index < marks.length; index += 1) {
            const [from, to] = marks[index] ?? [end, end];
            if (from >= end) break;
            const left = Math.max(from, at);
            const right = Math.min(to, end);
            if (left > at) parts.push({ text: line.slice(at - start, left - start) });
            if (right > left)
                parts.push({ text: line.slice(left - start, right - start), mark: index });
            at = Math.max(at, right);
        }
        if (at < end) parts.push({ text: line.slice(at - start) });
        start = end + 1;
        return parts;
    });
}

console.assert(
    JSON.stringify(
        markedLines(
            ['ab', 'cd', '', 'ef'],
            [
                [1, 4],
                [7, 8],
            ],
        ),
    ) ===
        '[[{"text":"a"},{"text":"b","mark":0}],[{"text":"c","mark":0},{"text":"d"}],[],[{"text":"e","mark":1},{"text":"f"}]]',
    'a mark across lines is cut at the line break',
);
