import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { t } from '@/lib/language';

type Children = { children: ReactNode };
type Press = { onClick: () => void };

function HeroLead({ children }: Children) {
    return (
        <p className="m-0 max-w-[60ch] text-[15px] leading-[1.6] text-balance text-muted-foreground">
            {t(children)}
        </p>
    );
}

function DropCard({
    icon,
    title,
    detail,
    kinds,
    error,
    children,
}: {
    icon: IconSvgElement;
    title: string;
    detail: string;
    kinds: string[];
    error?: string;
} & Children) {
    return (
        <section
            aria-label={t(title)}
            className="grid w-[min(680px,100%)] gap-3 rounded-2xl border border-dashed border-border-strong bg-card p-4 text-start"
        >
            <div className="flex flex-wrap items-center gap-3">
                <span className="grid size-11 flex-none place-items-center rounded-xl bg-primary-soft text-primary-text">
                    <HugeiconsIcon icon={icon} className="size-[22px]" />
                </span>
                <div className="min-w-0 flex-[1_1_220px]">
                    <h2 className="m-0 text-[15px] font-semibold tracking-[-.01em]">{t(title)}</h2>
                    <p className="m-0 text-sm text-muted-foreground">{t(detail)}</p>
                </div>
                <div className="flex flex-none gap-2">{t(children)}</div>
            </div>
            <ul aria-label={t('Works with')} className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                {kinds.map((kind) => (
                    <li
                        key={kind}
                        className="rounded-md bg-secondary px-2 py-0.5 text-xs text-muted-foreground"
                    >
                        {t(kind)}
                    </li>
                ))}
            </ul>
            {error ? (
                <p role="alert" className="m-0 text-sm text-destructive">
                    {error}
                </p>
            ) : null}
        </section>
    );
}

const quickGridVariants = cva('grid gap-3', {
    variants: { columns: { six: 'grid-cols-6', four: 'grid-cols-4', two: 'grid-cols-2' } },
    defaultVariants: { columns: 'four' },
});

function QuickGrid({ columns, children }: VariantProps<typeof quickGridVariants> & Children) {
    return <div className={quickGridVariants({ columns })}>{t(children)}</div>;
}

function QuickTile({ glyph, children, onClick }: { glyph: ReactNode } & Press & Children) {
    return (
        <button
            type="button"
            onClick={onClick}
            data-press
            className="flex min-h-14 min-w-0 cursor-pointer items-center gap-2.5 rounded-2xl border border-border bg-card px-3 py-2 text-start text-[13.5px] leading-[1.3] font-semibold shadow-[0_1px_2px_rgb(0_0_0/.04)] outline-offset-2 hover:border-border-strong hover:shadow-[0_16px_32px_-18px_rgb(0_0_0/.38)] focus-visible:outline-2 focus-visible:outline-ring motion-safe:transition-[border-color,box-shadow,translate] motion-safe:duration-200 motion-safe:hover:-translate-y-0.5"
        >
            {glyph}
            <span className="min-w-0">{t(children)}</span>
        </button>
    );
}

const rankListVariants = cva(
    'm-0 grid list-none gap-x-6 rounded-2xl border border-border bg-card px-4 py-2',
    {
        variants: { columns: { two: 'grid-cols-2', one: 'grid-cols-1' } },
        defaultVariants: { columns: 'two' },
    },
);

function RankList({ columns, children }: VariantProps<typeof rankListVariants> & Children) {
    return <ol className={rankListVariants({ columns })}>{t(children)}</ol>;
}

function RankRow({
    rank,
    glyph,
    title,
    detail,
    onClick,
}: { rank: number; glyph: ReactNode; title: string; detail: string } & Press) {
    return (
        <li>
            <button
                type="button"
                onClick={onClick}
                className="flex w-full min-w-0 cursor-pointer items-center gap-3 rounded-lg px-1 py-2 text-start hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
            >
                <span className="w-6 flex-none text-sm text-muted-foreground tabular-nums">
                    {String(rank).padStart(2, '0')}
                </span>
                {glyph}
                <span className="grid min-w-0">
                    <b className="truncate text-[13.5px] font-semibold">{t(title)}</b>
                    <span className="truncate text-xs text-muted-foreground">{t(detail)}</span>
                </span>
            </button>
        </li>
    );
}

export { DropCard, HeroLead, QuickGrid, QuickTile, RankList, RankRow };
