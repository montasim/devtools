import { AlertCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

function CalcSurface({ phone, children }: Children & { phone: boolean }) {
    return (
        <div
            className={cn(
                'flex min-w-0 flex-wrap content-start items-start justify-center gap-4 bg-canvas',
                'min-h-0 flex-1 overflow-auto',
                phone ? 'p-5' : 'p-6',
            )}
        >
            {t(children)}
        </div>
    );
}

function CalcBody({ children }: Children) {
    return <div className="grid w-full max-w-[420px] min-w-0 gap-3">{t(children)}</div>;
}

function CalcDisplay({
    flags,
    expression,
    result,
    error,
}: {
    flags: ReactNode;
    expression: string;
    result?: string;
    error?: string;
}) {
    return (
        <div className="grid min-w-0 gap-1.5 rounded-xl border border-border bg-card px-4 pt-3 pb-3.5 shadow-xs">
            <div className="flex flex-wrap items-center gap-1.5">{flags}</div>
            <div className="min-h-5 text-right font-mono text-md break-all text-muted-foreground">
                {expression || ' '}
            </div>
            <div aria-live="polite" className="flex min-h-[42px] items-end justify-end">
                {error ? (
                    <span className="flex items-center gap-1.5 text-md font-medium text-destructive">
                        <HugeiconsIcon icon={AlertCircleIcon} />
                        {error}
                    </span>
                ) : (
                    <span
                        className={cn(
                            'text-right text-[34px] leading-none font-bold tracking-[-0.02em] break-all tabular-nums',
                            result ? 'text-foreground' : 'text-muted-foreground',
                        )}
                    >
                        {result ?? '0'}
                    </span>
                )}
            </div>
        </div>
    );
}

function CalcFlag({ active = false, children }: Children & { active?: boolean }) {
    return (
        <Badge size="xs" tone={active ? 'success' : 'neutral'}>
            {t(children)}
        </Badge>
    );
}

function CalcKeypad({ label, children }: Children & { label: string }) {
    return (
        <div role="group" aria-label={t(label)} className="grid grid-cols-5 gap-1.5">
            {t(children)}
        </div>
    );
}

const calcKeyVariants = cva('h-11 min-w-0 px-1 font-semibold', {
    variants: {
        tone: {
            digit: 'text-lg',
            function: 'bg-secondary text-sm font-medium hover:bg-border',
            memory: 'bg-card/60 text-xs font-medium text-muted-foreground hover:text-foreground',
            operator:
                'border-primary/30 bg-primary-soft text-xl text-primary-text hover:bg-primary-soft/70',
            clear: 'text-sm',
            equals: 'h-auto text-2xl',
        },
        span: {
            one: '',
            wide: 'col-span-2',
            tall: 'row-span-2',
        },
    },
    defaultVariants: { tone: 'digit', span: 'one' },
});

const KEY_BUTTON = {
    digit: 'outline',
    function: 'outline',
    memory: 'outline',
    operator: 'outline',
    clear: 'outline-danger',
    equals: 'primary',
} as const;

function CalcKey({
    tone = 'digit',
    span,
    label,
    title,
    pressed,
    onPress,
}: VariantProps<typeof calcKeyVariants> & {
    label: ReactNode;
    title?: string;
    pressed?: boolean;
    onPress: () => void;
}) {
    return (
        <Button
            variant={KEY_BUTTON[tone ?? 'digit']}
            className={cn(
                calcKeyVariants({ tone, span }),
                pressed && 'border-primary bg-primary-soft text-primary-text',
            )}
            aria-pressed={pressed}
            aria-label={t(title)}
            title={t(title)}
            onClick={onPress}
        >
            {t(label)}
        </Button>
    );
}

function CalcHistory({ title, children }: Children & { title: string }) {
    return (
        <div className="grid w-full max-w-[420px] min-w-0 content-start gap-1 rounded-xl border border-border bg-card p-2 md:w-[260px]">
            <span className="px-2 pt-1 pb-0.5 text-xs font-semibold text-muted-foreground uppercase">
                {t(title)}
            </span>
            {t(children)}
        </div>
    );
}

function CalcHistoryItem({
    expression,
    value,
    onPick,
}: {
    expression: string;
    value: string;
    onPick: () => void;
}) {
    return (
        <Button
            variant="ghost"
            className="grid h-auto w-full justify-items-end gap-0.5 px-2 py-1.5 text-right"
            onClick={onPick}
        >
            <span className="max-w-full truncate font-mono text-xs font-normal text-muted-foreground">
                {expression}
            </span>
            <span className="max-w-full truncate text-md font-semibold text-foreground tabular-nums">
                {value}
            </span>
        </Button>
    );
}

function CalcNote({ children }: Children) {
    return <span className="px-2 pb-1 text-sm text-muted-foreground">{t(children)}</span>;
}

export {
    CalcBody,
    CalcDisplay,
    CalcFlag,
    CalcHistory,
    CalcHistoryItem,
    CalcKey,
    CalcKeypad,
    CalcNote,
    CalcSurface,
};
