import { Add01Icon, Cancel01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';

export interface Pair {
    on: boolean;
    key: string;
    value: string;
}
export const emptyPair = (): Pair => ({ on: true, key: '', value: '' });

const FIELD =
    'h-8 min-w-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 font-mono text-xs outline-none focus:border-brand-400 focus:bg-white dark:border-white/10 dark:bg-white/5';

/** Rows of name and value, each with an on/off box; the last row is always empty for typing. */
export function PairEditor({
    pairs,
    onChange,
    keyLabel,
    valueLabel,
}: {
    pairs: Pair[];
    onChange: (pairs: Pair[]) => void;
    keyLabel: string;
    valueLabel: string;
}) {
    const set = (i: number, patch: Partial<Pair>) =>
        onChange(pairs.map((p, j) => (j === i ? { ...p, ...patch } : p)));
    return (
        <div className="grid gap-1.5 p-3">
            {pairs.map((p, i) => (
                <div
                    key={i}
                    className="grid grid-cols-[auto_minmax(0,1fr)_minmax(0,1.4fr)_auto] items-center gap-1.5"
                >
                    <Checkbox
                        checked={p.on}
                        onCheckedChange={(c) => set(i, { on: c === true })}
                        aria-label={`Send ${p.key || 'this row'}`}
                    />
                    <input
                        className={FIELD}
                        placeholder={keyLabel}
                        aria-label={keyLabel}
                        value={p.key}
                        onChange={(e) => set(i, { key: e.target.value })}
                    />
                    <input
                        className={FIELD}
                        placeholder={valueLabel}
                        aria-label={valueLabel}
                        value={p.value}
                        onChange={(e) => set(i, { value: e.target.value })}
                    />
                    <button
                        type="button"
                        aria-label="Remove row"
                        // A lone empty row has nothing to remove.
                        disabled={pairs.length === 1 && !p.key && !p.value}
                        onClick={() => onChange(pairs.filter((_, j) => j !== i))}
                        className="grid size-7 disabled:invisible place-items-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={14} />
                    </button>
                </div>
            ))}
            <Button
                variant="ghost"
                size="sm"
                className="justify-self-start"
                onClick={() => onChange([...pairs, emptyPair()])}
            >
                <HugeiconsIcon icon={Add01Icon} size={14} />
                Add
            </Button>
        </div>
    );
}

/** Rows that are on and named. */
export const activePairs = (pairs: Pair[]): [string, string][] =>
    pairs.filter((p) => p.on && p.key.trim()).map((p) => [p.key.trim(), p.value]);
