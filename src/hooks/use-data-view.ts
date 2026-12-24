import { useMemo, useState } from 'react';

import { dataView, isReport, resultGrid } from '@/lib/data-views';
import { foldable, treeRows, type JsonRow } from '@/lib/json-rows';
import { readJson } from '@/lib/json-tree';
import type { ToolValue } from '@/stores/tool-values';

const PAGE = 500;

export function useDataView(
    id: string,
    values: Record<string, ToolValue | undefined>,
    result: string,
) {
    const kind = result ? dataView(id, values, result) : undefined;
    const [find, setFind] = useState('');
    const [most, setMost] = useState(PAGE);
    const [picked, setPicked] = useState<JsonRow>();
    const [turned, setTurned] = useState<{ root: unknown; ids: Set<string> }>();
    const grid = useMemo(
        () => (kind === 'table' ? resultGrid(values, result) : undefined),
        [kind, values, result],
    );
    const root = useMemo(
        () => (kind === 'tree' ? readJson(result).node : undefined),
        [kind, result],
    );
    const collapse = values['expand-collapse'] === 'Collapse';
    const start = useMemo(() => new Set(root && collapse ? foldable(root) : []), [root, collapse]);
    const folded = turned && turned.root === start ? turned.ids : start;
    const wanted = find.trim().toLowerCase();
    const found = useMemo(
        () =>
            grid?.rows.filter(
                (row) => !wanted || row.some((cell) => cell.toLowerCase().includes(wanted)),
            ),
        [grid, wanted],
    );
    const tree = useMemo(
        () => (root ? treeRows(root, folded, most, wanted) : undefined),
        [root, folded, most, wanted],
    );
    const total = found?.length ?? tree?.total ?? 0;
    return {
        kind,
        report: isReport(id, values),
        find,
        setFind: (next: string) => {
            setFind(next);
            setMost(PAGE);
        },
        columns: grid?.columns ?? [],
        rows: found?.slice(0, most) ?? [],
        tree: tree?.rows ?? [],
        total,
        all: grid?.rows.length ?? 0,
        more: Math.max(0, total - most),
        showMore: () => setMost(most + PAGE),
        picked: root ? picked : undefined,
        pick: setPicked,
        fold: (row: string) => {
            const ids = new Set(folded);
            if (!ids.delete(row)) ids.add(row);
            setTurned({ root: start, ids });
        },
    };
}

export type DataViewState = ReturnType<typeof useDataView>;
