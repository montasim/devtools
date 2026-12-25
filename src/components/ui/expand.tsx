import type { CSSProperties, ReactNode } from 'react';
import { useState } from 'react';

import { useRecentChange } from '@/hooks/use-recent-change';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

function Expand({
    open,
    memory,
    list,
    children,
}: {
    open: boolean;
    memory?: string;
    list?: boolean;
    children: ReactNode;
}) {
    const already = useRecentChange(memory, open);
    const [was, setWas] = useState(open);
    const [moved, setMoved] = useState(already !== null);
    const [kept, setKept] = useState(open || already !== null);
    if (open !== was) {
        setWas(open);
        setMoved(true);
        setKept(true);
    }
    if (!open && !kept) return null;
    return (
        <div
            data-slot="expand"
            data-state={open ? 'open' : 'closed'}
            data-moved={moved ? '' : undefined}
            inert={!open}
            style={already ? ({ '--already': `-${already}ms` } as CSSProperties) : undefined}
            onAnimationEnd={(event) => {
                if (event.target === event.currentTarget && event.animationName === 'expand-out')
                    setKept(false);
            }}
        >
            <div data-slot="expand-body" className={cn(list && 'flex flex-col gap-px')}>
                {t(children)}
            </div>
        </div>
    );
}

export { Expand };
