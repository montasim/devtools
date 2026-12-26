import { findColumn, listOf, type Grid } from '@/lib/csv-table';
import { ToolError } from '@/tools/define';

export type NumberedGrid = Grid & { tab?: number };
export type Keys = { name: string; at: number[][]; isUnique: boolean };

export const columnsText = (grid: Grid | undefined) =>
    `${(grid?.columns ?? []).slice(0, 20).join(', ')}${(grid?.columns.length ?? 0) > 20 ? '…' : ''}`;

export const tidyCell = (cell: string) =>
    cell.normalize('NFKC').trim().replace(/\s+/g, ' ').toLowerCase();

export function partners(names: string[], others: string[]) {
    const taken = new Set<number>();
    const take = (isSame: (other: string) => boolean) => {
        const at = others.findIndex((other, place) => !taken.has(place) && isSame(other.trim()));
        if (at >= 0) taken.add(at);
        return at;
    };
    const exact = names.map((name) => take((other) => other === name.trim()));
    return exact.map((at, place) => {
        const name = names[place]?.trim().toLowerCase() ?? '';
        return at >= 0 || !name ? at : take((other) => other.toLowerCase() === name);
    });
}

function keyQuality(grids: Grid[], once: Grid[], name: string, isLoose: boolean) {
    const cells = (grid: Grid) => {
        const at = findColumn(grid, name);
        return grid.rows
            .map((row) => (isLoose ? tidyCell(row[at] ?? '') : (row[at] ?? '').trim()))
            .filter(Boolean);
    };
    const [first = new Set<string>(), ...others] = grids.map((grid) => new Set(cells(grid)));
    const matched = others.map(
        (other) =>
            [...first].filter((cell) => other.has(cell)).length /
            Math.max(1, Math.min(first.size, other.size)),
    );
    return {
        share: Math.min(...matched),
        isUnique: once.every((grid) => {
            const list = cells(grid);
            return list.length === grid.rows.length && new Set(list).size === list.length;
        }),
    };
}

function chosenKeys(grids: NumberedGrid[], setting: string): Keys {
    const parts = listOf(setting).map((part) =>
        part
            .split('=')
            .map((name) => name.trim())
            .filter(Boolean),
    );
    const at = grids.map((grid, table) =>
        parts.map((names) => {
            const own = names[Math.min(table, names.length - 1)] ?? '';
            const found = [own, ...names]
                .map((name) => findColumn(grid, name))
                .find((column) => column >= 0);
            if (found === undefined)
                throw new ToolError(
                    `Table ${grid.tab ?? table + 1} has no column “${names.join('”, “')}”`,
                    `Its columns are ${columnsText(grid)}. When the names differ, write both, like email=mail.`,
                );
            return found;
        }),
    );
    return { name: parts.map((names) => names.join(' = ')).join(' + '), at, isUnique: false };
}

export function sharedKey(grids: Grid[], once: Grid[], isLoose: boolean): Keys | undefined {
    const shared = (grids[0]?.columns ?? []).flatMap((name) => {
        const at = grids.map((grid) => [findColumn(grid, name)]);
        return at.every(([column = -1]) => column >= 0)
            ? [{ name, at, ...keyQuality(grids, once, name, isLoose) }]
            : [];
    });
    const matching = shared.filter(({ share }) => share > 0);
    const known = matching.length ? matching : shared;
    const unique = known.filter(({ isUnique }) => isUnique);
    const most = (list: typeof shared) => Math.max(0, ...list.map(({ share }) => share));
    const best =
        unique.find(({ share }) => share >= most(unique) / 2) ??
        known.find(({ share }) => share === most(known));
    return best && { name: best.name, at: best.at, isUnique: best.isUnique };
}

export function keysFor(grids: NumberedGrid[], setting: string, isLoose: boolean): Keys {
    if (listOf(setting).length) return chosenKeys(grids, setting);
    const found = sharedKey(grids, grids.slice(1), isLoose);
    if (!found)
        throw new ToolError(
            'The tables share no column',
            `Write which columns belong together in Key columns, like email=mail. Table 1 has ${columnsText(grids[0])}. Table 2 has ${columnsText(grids[1])}.`,
        );
    return found;
}

export function keyOf(row: string[], at: number[], isLoose: boolean) {
    const cells = at.map((column) => row[column] ?? '');
    if (cells.every((cell) => !cell.trim())) return undefined;
    return JSON.stringify(isLoose ? cells.map(tidyCell) : cells);
}

export function rowsByKey(rows: string[][], at: number[], isLoose: boolean) {
    const index = new Map<string, number[]>();
    rows.forEach((row, place) => {
        const key = keyOf(row, at, isLoose);
        if (key === undefined) return;
        const list = index.get(key);
        if (list) list.push(place);
        else index.set(key, [place]);
    });
    return index;
}

const table = (columns: string, ...rows: string[]): Grid => ({
    columns: columns.split(','),
    rows: rows.map((row) => row.split(',')),
});
const placed = (setting: string, ...grids: Grid[]) =>
    JSON.stringify(keysFor(grids, setting, true).at);

console.assert(
    placed('', table('team,id', 'a,1', 'a,2'), table('id,team', '1,a', '2,a')) === '[[1],[0]]' &&
        placed('email=mail', table('email,x', 'a,1'), table('x,mail', '1,a')) === '[[0],[1]]' &&
        placed('id=ref', table('id,ref', '1,2'), table('id,ref', '1,2')) === '[[0],[1]]' &&
        placed('', table('id,x', '1,a', '1,b'), table('id,x', '1,p', '1,q')) === '[[0],[0]]' &&
        placed(
            '',
            table('id,team', '1,a', '2,a', '3,b', '4,b', '5,a'),
            table('id,team', '1,a', '3,b'),
        ) === '[[0],[0]]' &&
        placed('', table('mail,x', 'A,1', 'B,1'), table('mail,x', 'a,1', 'b,1')) === '[[0],[0]]',
    'the key is the column that names each row once and matches, and two names pair up in order',
);
console.assert(
    partners(['id', 'X', 'x'], ['x', 'ID', 'y']).join() === '1,-1,0',
    'a column pairs with the one spelled the same before one in other capitals',
);
console.assert(
    keyOf([' Ada  L '], [0], true) === keyOf(['ada l'], [0], true) &&
        keyOf([' '], [0], true) === undefined,
    'an empty key never matches',
);
