import { ArrowDown01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { Token } from '@/components/ui/code';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { textOf, type JsonRow } from '@/lib/json-rows';
import { pathOf } from '@/lib/json-path';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

const TONES = {
    string: 'string',
    number: 'number',
    literal: 'keyword',
    array: 'muted',
    object: 'muted',
} as const;

function JsonTree({
    rows,
    selected,
    showPath,
    wrap,
    onSelect,
    onFold,
}: {
    rows: JsonRow[];
    selected?: string;
    showPath?: boolean;
    wrap?: boolean;
    onSelect: (row: JsonRow) => void;
    onFold: (id: string) => void;
}) {
    const [moved, setMoved] = useState(false);
    const fold = (id: string) => {
        setMoved(true);
        onFold(id);
    };
    const move = (list: HTMLElement, from: number, step: number) =>
        list.querySelectorAll<HTMLElement>('[role=treeitem]')[from + step]?.focus();
    return (
        <div
            data-moved={moved ? '' : undefined}
            role="tree"
            dir="ltr"
            aria-label={t('JSON tree')}
            className="py-1.5 code-text leading-[1.9]"
        >
            {rows.map((row, index) => (
                <div
                    key={row.id}
                    role="treeitem"
                    aria-level={row.depth + 1}
                    aria-expanded={row.open}
                    aria-selected={row.id === selected}
                    tabIndex={row.id === selected || (!selected && !index) ? 0 : -1}
                    style={{ paddingLeft: 20 + row.depth * 16 }}
                    className={cn(
                        'flex cursor-pointer items-start gap-1 pe-5 hover:bg-muted focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
                        row.id === selected && 'bg-primary-soft hover:bg-primary-soft',
                    )}
                    onClick={() => onSelect(row)}
                    onDoubleClick={() => row.open !== undefined && fold(row.id)}
                    onKeyDown={(event) => {
                        const list = event.currentTarget.parentElement;
                        if (event.key === 'ArrowDown' && list) move(list, index, 1);
                        else if (event.key === 'ArrowUp' && list) move(list, index, -1);
                        else if (event.key === 'Enter' || event.key === ' ') onSelect(row);
                        else if (
                            (event.key === 'ArrowRight' && row.open === false) ||
                            (event.key === 'ArrowLeft' && row.open)
                        )
                            fold(row.id);
                        else return;
                        event.preventDefault();
                    }}
                >
                    {row.open === undefined ? (
                        <span className="w-4 flex-none" />
                    ) : (
                        <button
                            type="button"
                            tabIndex={-1}
                            aria-label={row.open ? t('Fold') : t('Unfold')}
                            className="mt-[3px] flex size-4 flex-none cursor-pointer items-center justify-center text-muted-foreground [&>svg]:size-3.5"
                            onClick={(event) => {
                                event.stopPropagation();
                                fold(row.id);
                            }}
                        >
                            <HugeiconsIcon icon={row.open ? ArrowDown01Icon : ArrowRight01Icon} />
                        </button>
                    )}
                    <span className={wrap ? 'wrap-anywhere whitespace-pre-wrap' : 'truncate'}>
                        {showPath ? (
                            <Token kind="muted">{`${pathOf(row.path)}: `}</Token>
                        ) : row.label === undefined ? null : (
                            <Token kind="name">{`${row.label}: `}</Token>
                        )}
                        <Token kind={TONES[row.node.kind]}>{textOf(row.node)}</Token>
                    </span>
                </div>
            ))}
        </div>
    );
}

export { JsonTree };
