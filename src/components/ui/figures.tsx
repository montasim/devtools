import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';
import type { ReactNode } from 'react';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

const formPanelVariants = cva('grid min-h-0 content-start overflow-auto bg-card', {
    variants: {
        pad: {
            md: 'gap-3 p-5',
            document: 'gap-3 p-5',
            note: 'gap-2.5 p-5',
            sidebar: 'gap-3 p-0',
            tree: 'gap-1 px-5 py-3',
        },
    },
    defaultVariants: { pad: 'md' },
});

function FormPanel({ pad, children }: VariantProps<typeof formPanelVariants> & Children) {
    return <div className={formPanelVariants({ pad })}>{t(children)}</div>;
}

function ResultPanel({ narrow, children }: { narrow?: boolean } & Children) {
    return (
        <div
            className={cn(
                'grid min-h-0 min-w-0 flex-1 content-start gap-3.5 overflow-auto bg-card p-5',
                narrow && '*:max-w-md',
            )}
        >
            {t(children)}
        </div>
    );
}

function StackedPanels({ children }: Children) {
    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-auto *:min-h-fit">{t(children)}</div>
    );
}

function Figure({ label, value }: { label: string; value: string }) {
    return (
        <div>
            <span className="text-muted-foreground">{t(label)}</span>
            <div className="text-[34px] font-bold tracking-[-0.02em]">{t(value)}</div>
        </div>
    );
}

function StatGrid({ children }: Children) {
    return <div className="grid grid-cols-2 gap-2.5">{t(children)}</div>;
}

function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="rounded-[10px] bg-secondary px-3 py-2.5">
            <span className="text-xs text-muted-foreground">{t(label)}</span>
            <div className="text-xl font-semibold">{t(value)}</div>
        </div>
    );
}

type Part = { label: string; share: number; color: string };

function ShareBar({ parts }: { parts: Part[] }) {
    return (
        <div className="grid gap-3.5">
            <div
                role="img"
                aria-label={parts.map((part) => `${part.label} ${part.share}%`).join(', ')}
                className="flex h-3 overflow-hidden rounded-md"
            >
                {parts.map((part) => (
                    <span
                        key={part.label}
                        style={{ width: `${part.share}%`, background: part.color }}
                    />
                ))}
            </div>
            <div className="flex gap-3.5 text-xs text-muted-foreground">
                {parts.map((part) => (
                    <span key={part.label}>
                        ■ {t(part.label)} {part.share}%
                    </span>
                ))}
            </div>
        </div>
    );
}

const ringVariants = cva('flex aspect-square items-center justify-center rounded-full', {
    variants: { size: { lg: 'w-[280px]', sm: 'w-[220px]' } },
    defaultVariants: { size: 'lg' },
});

function TimerRing({
    progress,
    time,
    label,
    size,
}: { progress: number; time: string; label: string } & VariantProps<typeof ringVariants>) {
    return (
        <div
            role="timer"
            aria-label={`${time}, ${t(label)}`}
            className={ringVariants({ size })}
            style={{
                background: `conic-gradient(var(--primary) 0 ${progress}%, var(--border) 0)`,
            }}
        >
            <div className="flex aspect-square w-[88%] flex-col items-center justify-center rounded-full bg-card">
                <span
                    className="font-mono leading-[1.75] font-medium"
                    style={{
                        fontSize: Math.min(
                            44,
                            Math.floor((size === 'sm' ? 290 : 370) / time.length),
                        ),
                    }}
                >
                    {time}
                </span>
                <span className="text-muted-foreground">{t(label)}</span>
            </div>
        </div>
    );
}

function PreviewTile({ color, label }: { color: string; label: string }) {
    return (
        <div
            role="img"
            aria-label={t(label)}
            className="h-[110px] rounded-md"
            style={{ background: color }}
        />
    );
}

const resultCardVariants = cva(
    'grid gap-3.5 rounded-[14px] border border-border-strong bg-card p-[18px]',
    {
        variants: {
            size: { sm: 'w-[400px] max-w-full', md: 'w-[560px] max-w-full', full: 'w-full' },
        },
        defaultVariants: { size: 'md' },
    },
);

function ResultCard({ size, children }: VariantProps<typeof resultCardVariants> & Children) {
    return <div className={resultCardVariants({ size })}>{t(children)}</div>;
}

const secretValueVariants = cva(
    'font-mono leading-[1.75] tracking-[1px] break-all text-foreground',
    {
        variants: { size: { lg: 'text-[24px]', md: 'text-[18px]' } },
        defaultVariants: { size: 'lg' },
    },
);

function SecretValue({ size, children }: VariantProps<typeof secretValueVariants> & Children) {
    return (
        <output aria-label={t('Generated value')} className={secretValueVariants({ size })}>
            {children}
        </output>
    );
}

function Meter({
    label,
    value,
    percent,
}: {
    label: string;
    value: React.ReactNode;
    percent: number;
}) {
    return (
        <div className="grid gap-1">
            <div className="flex justify-between">
                <span className="text-muted-foreground">{t(label)}</span>
                <span className="font-semibold text-primary">{t(value)}</span>
            </div>
            <div
                role="meter"
                aria-label={t(label)}
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-1.5 overflow-hidden rounded-full bg-secondary"
            >
                <div className="h-full rounded-full bg-primary" style={{ width: `${percent}%` }} />
            </div>
        </div>
    );
}

function ControlRow({ children }: Children) {
    return (
        <div className="flex flex-wrap gap-2 has-[>[data-variant=ghost][data-size=icon-sm]:first-child]:-ms-[7px]">
            {t(children)}
        </div>
    );
}

export {
    ControlRow,
    Figure,
    FormPanel,
    Meter,
    PreviewTile,
    ResultCard,
    SecretValue,
    ResultPanel,
    ShareBar,
    StackedPanels,
    Stat,
    StatGrid,
    TimerRing,
};
