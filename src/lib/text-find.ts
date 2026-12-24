import { createElement, isValidElement, type ReactNode } from 'react';

export const nodeText = (node: ReactNode): string =>
    typeof node === 'string' || typeof node === 'number'
        ? String(node)
        : Array.isArray(node)
          ? node.map(nodeText).join('')
          : isValidElement<{ children?: ReactNode }>(node)
            ? nodeText(node.props.children)
            : '';

const wordOf = (query: string) => query.trim().toLowerCase();

export function rowsMatching<Row extends string[]>(rows: Row[], query: string, numbered = false) {
    const word = wordOf(query);
    if (!word) return rows;
    return rows.filter((row) =>
        row.slice(numbered ? 1 : 0).some((cell) => cell.toLowerCase().includes(word)),
    );
}

export function linesMatching(lines: ReactNode[], query: string) {
    const word = wordOf(query);
    return lines.map((line) => Boolean(word) && nodeText(line).toLowerCase().includes(word));
}

console.assert(
    nodeText(['a ', createElement('b', null, 'b', 2)]) === 'a b2',
    'text of nested nodes',
);
console.assert(
    rowsMatching(
        [
            ['1', 'Kofi'],
            ['2', 'Mei'],
        ],
        ' kofi',
        true,
    ).length === 1,
    'rows match case-insensitively',
);
console.assert(rowsMatching([['1', 'x']], '1', true).length === 0, 'row number is skipped');
console.assert(
    linesMatching(['id: 1', createElement('span', null, 'total')], 'TOT').join() === 'false,true',
    'lines match inside elements',
);
