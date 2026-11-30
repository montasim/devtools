import { ArrowRight01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { createContext, useContext, useState } from 'react';

import { cn } from '@/lib/utils';

import { type Json, isObject, typeOf } from '../../engine';

const TONE = {
    string: 'tok-str',
    number: 'tok-num',
    boolean: 'tok-bool',
    null: 'tok-null',
} as const;

/** "Expand all" / "Collapse all" broadcast: a version number plus the target state. */
export const TreeCommand = createContext<{ version: number; open: boolean }>({
    version: 0,
    open: true,
});

function Node({ name, value, depth }: { name: string | null; value: Json; depth: number }) {
    const cmd = useContext(TreeCommand);
    const [open, setOpen] = useState(depth < 2);
    // A new Expand/Collapse all command applies once (React's "adjust state when a prop changes")
    const [seenCmd, setSeenCmd] = useState(cmd);
    if (cmd !== seenCmd) {
        setSeenCmd(cmd);
        if (cmd.version) setOpen(cmd.open);
    }

    const label =
        name === null ? (
            <span className="text-slate-500 dark:text-slate-400">root</span>
        ) : (
            <span className="tok-key">{name}</span>
        );
    if (!isObject(value) && !Array.isArray(value)) {
        return (
            <div className="flex items-baseline gap-1.5 px-1 py-0.5 pl-5">
                <span>{label}</span>
                <span className="tok-punc">:</span>
                <span className={`${TONE[typeOf(value) as keyof typeof TONE]} break-all`}>
                    {JSON.stringify(value)}
                </span>
            </div>
        );
    }
    const entries: [string, Json][] = Array.isArray(value)
        ? value.map((v, i) => [String(i), v])
        : Object.entries(value);
    const meta = Array.isArray(value)
        ? `[ ] ${entries.length} item${entries.length === 1 ? '' : 's'}`
        : `{ } ${entries.length} key${entries.length === 1 ? '' : 's'}`;
    return (
        <div className={depth ? 'pl-4' : 'pl-0'}>
            <button
                type="button"
                onClick={() => setOpen(!open)}
                aria-expanded={open}
                className="tree-row flex w-full cursor-pointer items-center gap-1.5 rounded px-1 py-0.5 text-left hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5"
            >
                <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    size={12}
                    className={cn('tree-chev text-slate-400', open && 'is-open')}
                />
                {label}
                <span className="text-xs text-slate-400">{meta}</span>
            </button>
            {open && (
                <div className="tree-children ml-2 border-l border-slate-200 pl-2 dark:border-white/10">
                    {entries.map(([k, v]) => (
                        <Node key={k} name={k} value={v} depth={depth + 1} />
                    ))}
                </div>
            )}
        </div>
    );
}

/** Tree view: every object and list opens and closes (the first two levels start open). */
export function TreeView({ value }: { value: Json }) {
    return (
        <div className="p-4 font-mono text-[13px] leading-6">
            <Node name={null} value={value} depth={0} />
        </div>
    );
}
