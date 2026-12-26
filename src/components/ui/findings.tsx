import {
    Alert02Icon,
    AlertCircleIcon,
    ArrowRight01Icon,
    BulbIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { cn } from '@/lib/utils';
import { currentDirection, t } from '@/lib/language';

export type Finding = {
    level: 'Error' | 'Warning' | 'Tip';
    place?: string;
    text: string;
    fix?: string;
    onOpen?: () => void;
};

const LOOKS = {
    Error: { icon: AlertCircleIcon, tone: 'text-destructive', name: 'Mistake' },
    Warning: { icon: Alert02Icon, tone: 'text-warning', name: 'Risk' },
    Tip: { icon: BulbIcon, tone: 'text-muted-foreground', name: 'Tip' },
};

const apart = (text: string) =>
    currentDirection() === 'rtl' ? text.replace(/“[^”]*”|(?<!\w)\.env\b/g, '\u2068$&\u2069') : text;

const ROW = 'flex w-full items-start gap-2.5 border-b border-border px-5 py-2.5 text-start';

function FindingRow({ level, place, text, fix, onOpen }: Finding) {
    const look = LOOKS[level];
    const body = (
        <>
            <HugeiconsIcon
                icon={look.icon}
                role="img"
                aria-label={t(look.name)}
                className={cn('mt-px size-[17px] flex-none', look.tone)}
            />
            <span className="grid min-w-0 flex-1 gap-0.5">
                <span className="wrap-anywhere">{apart(t(text))}</span>
                {fix ? (
                    <span className="text-xs wrap-anywhere text-muted-foreground">
                        {apart(t(fix))}
                    </span>
                ) : null}
            </span>
            {place ? (
                <span className="flex-none text-xs text-muted-foreground tabular-nums">
                    {t(place)}
                </span>
            ) : null}
            {onOpen ? (
                <HugeiconsIcon
                    icon={ArrowRight01Icon}
                    className="mt-px size-[15px] flex-none text-muted-foreground rtl:rotate-180"
                />
            ) : null}
        </>
    );
    return onOpen ? (
        <button
            type="button"
            data-copy="keep"
            onClick={onOpen}
            className={cn(
                ROW,
                'cursor-pointer hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
            )}
        >
            {body}
        </button>
    ) : (
        <div className={ROW}>{body}</div>
    );
}

function FindingList({ findings }: { findings: Finding[] }) {
    return (
        <ul className="bg-card text-sm">
            {findings.map((finding, at) => (
                <li key={at}>
                    <FindingRow {...finding} />
                </li>
            ))}
        </ul>
    );
}

export { FindingList };
