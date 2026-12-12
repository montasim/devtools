import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import { useUiStore } from '@/stores/ui-store';

import { type Json, isObject, typeOf } from '../../engine';
import { toTable } from '../../engine/convert';
import { CodeView } from './code-view';
import { NoMatches } from './states';
import { TableView } from './table-view';

const TONE = {
    string: 'tok-str',
    number: 'tok-num',
    boolean: 'tok-bool',
    null: 'tok-null',
} as const;

/** $.data.orders[2].total: the JSONPath of a child (odd keys go in brackets). */
export const childPath = (parent: string, key: string, list: boolean) =>
    list
        ? `${parent}[${key}]`
        : /^[A-Za-z_$][\w$]*$/.test(key)
          ? `${parent}.${key}`
          : `${parent}[${JSON.stringify(key)}]`;

/** Does this key, or anything in this value, contain the Find text? */
// shortcut: re-walks each subtree per node (fine for viewer-sized data); memoize if huge files lag
function contains(name: string | null, value: Json, find: string): boolean {
    if (name !== null && name.toLowerCase().includes(find)) return true;
    if (isObject(value)) return Object.entries(value).some(([k, v]) => contains(k, v, find));
    if (Array.isArray(value)) return value.some((v) => contains(null, v, find));
    return JSON.stringify(value).toLowerCase().includes(find);
}

function Node({
    name,
    value,
    depth,
    path,
}: {
    name: string | null;
    value: Json;
    depth: number;
    path: string;
}) {
    // "Expand all" / "Collapse all" from the result header (the UI store)
    const cmd = useUiStore((s) => s.tree);
    const find = useUiStore((s) => s.treeFind.trim().toLowerCase());
    const selected = useUiStore((s) => s.treeSelected === path);
    const select = useUiStore((s) => s.setTreeSelected);
    const [open, setOpen] = useState(depth < 2);
    // A new Expand/Collapse all command applies once (React's "adjust state when a prop changes")
    const [seenCmd, setSeenCmd] = useState(cmd);
    if (cmd !== seenCmd) {
        setSeenCmd(cmd);
        if (cmd.version) setOpen(cmd.open);
    }
    // Find hides what doesn't match and opens what does
    if (find && depth && !contains(name, value, find)) return null;
    const shown = open || !!find;
    const hit = !!find && name !== null && name.toLowerCase().includes(find);

    const label =
        name === null ? (
            <span className="text-slate-500 dark:text-slate-400">root</span>
        ) : (
            <span
                className={cn('tok-key', hit && 'rounded-sm bg-amber-200/70 dark:bg-amber-500/30')}
            >
                {name}
            </span>
        );
    if (!isObject(value) && !Array.isArray(value)) {
        const text = JSON.stringify(value);
        return (
            <button
                type="button"
                onClick={() => select(path)}
                aria-current={selected || undefined}
                className={cn(
                    'flex w-full items-baseline gap-1.5 rounded px-1 py-0.5 pl-5 text-left hover:bg-slate-100 dark:hover:bg-white/5',
                    selected && 'bg-brand-50 dark:bg-brand-900/30',
                )}
            >
                <span>{label}</span>
                <span className="tok-punc">:</span>
                <span
                    className={cn(
                        TONE[typeOf(value) as keyof typeof TONE],
                        'break-all',
                        find &&
                            text.toLowerCase().includes(find) &&
                            'rounded-sm bg-amber-200/70 dark:bg-amber-500/30',
                    )}
                >
                    {text}
                </span>
            </button>
        );
    }
    const list = Array.isArray(value);
    const entries: [string, Json][] = list
        ? value.map((v, i) => [String(i), v])
        : Object.entries(value);
    const meta = list
        ? `[ ] ${entries.length} item${entries.length === 1 ? '' : 's'}`
        : `{ } ${entries.length} key${entries.length === 1 ? '' : 's'}`;
    return (
        <div className={depth ? 'pl-4' : 'pl-0'}>
            <button
                type="button"
                onClick={() => {
                    setOpen(!open);
                    select(path);
                }}
                aria-expanded={shown}
                aria-current={selected || undefined}
                className={cn(
                    'tree-row flex w-full cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-left hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5',
                    selected && 'bg-brand-50 dark:bg-brand-900/30',
                )}
            >
                <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={12}
                    className={cn('tree-chev text-slate-400', shown && 'is-open')}
                />
                {label}
                <span className="text-xs text-slate-400">{meta}</span>
            </button>
            {shown && (
                <div className="tree-children ml-2 border-l border-slate-200 pl-2 dark:border-white/10">
                    {entries.map(([k, v]) => (
                        <Node
                            key={k}
                            name={k}
                            value={v}
                            depth={depth + 1}
                            path={childPath(path, k, list)}
                        />
                    ))}
                </div>
            )}
        </div>
    );
}

/**
 * Tree view: every object and list opens and closes (the first two levels start open); a row
 * selects its node. The strip's Tree · Raw · Table shows the same data as text or as a table.
 */
export function TreeView({ value }: { value: Json }) {
    const mode = useUiStore((s) => s.treeMode);
    const find = useUiStore((s) => s.treeFind.trim().toLowerCase());
    if (mode === 'raw')
        return <CodeView text={JSON.stringify(value, null, 2)} language="json" wrap={false} />;
    if (mode === 'table') {
        let table: ReturnType<typeof toTable>;
        try {
            table = toTable(value);
        } catch {
            return (
                <NoMatches title="No table here">
                    This data has no list of records to show as a table. Choose Tree or Raw.
                </NoMatches>
            );
        }
        const { cols, rows } = table;
        return (
            <TableView
                cols={cols}
                rows={rows}
                note="The list in this data as a table (nested fields become a.b columns)."
                empty="There is no list of records here to show as a table."
            />
        );
    }
    if (find && !contains(null, value, find))
        return <NoMatches>Nothing matches “{find}”. Try part of a key or a value.</NoMatches>;
    return (
        <div className="p-4 font-mono text-[13px] leading-6">
            <Node name={null} value={value} depth={0} path="$" />
        </div>
    );
}
