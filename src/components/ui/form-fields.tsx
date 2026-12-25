import { AlertCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

function FormField({
    label,
    hint,
    missing,
    inline,
    children,
}: { label: ReactNode; hint?: string; missing?: string; inline?: boolean } & Children) {
    if (inline)
        return (
            <div
                data-slot="form-field"
                className="flex min-h-7 items-center justify-between gap-2 text-xs text-muted-foreground has-[[data-slot=field-problem]]:flex-wrap [&_*]:text-xs [&_[data-slot=input]]:w-44! [&_[data-slot=input]]:flex-none [&_[data-slot=select-trigger]]:w-44! [&_[data-slot=select-trigger]]:min-w-0! [&>[data-slot=button]]:min-w-44"
            >
                <span>{t(label)}</span>
                {t(children)}
            </div>
        );
    return (
        <div className="grid gap-1 text-xs text-muted-foreground [&_*]:text-xs [&_[data-slot=button]]:text-muted-foreground [&_[data-slot=input]]:text-muted-foreground [&_[data-slot=select-value]]:text-muted-foreground">
            <span className="flex justify-between">
                <span className="font-medium text-foreground">{t(label)}</span>
                {hint ? <span>{t(hint)}</span> : null}
            </span>
            {t(children)}
            {missing ? (
                <span
                    role="alert"
                    className="block text-warning [&>svg]:inline-block [&>svg]:size-[17px] [&>svg]:align-[-2.55px]"
                >
                    <HugeiconsIcon icon={AlertCircleIcon} /> {missing}
                </span>
            ) : null}
        </div>
    );
}

const fieldGridVariants = cva('grid gap-2', {
    variants: {
        columns: {
            single: 'grid-cols-1',
            pair: 'grid-cols-2',
            items: 'grid-cols-[1fr_48px_80px] gap-x-1.5 gap-y-1',
        },
    },
    defaultVariants: { columns: 'pair' },
});

function FieldGrid({ columns, children }: VariantProps<typeof fieldGridVariants> & Children) {
    return <div className={fieldGridVariants({ columns })}>{t(children)}</div>;
}

function ColumnLabel({ children }: Children) {
    return <span className="text-xs text-muted-foreground">{t(children)}</span>;
}

function FormHeading({
    title,
    detail,
    progress,
    size = 'md',
}: {
    title: string;
    detail: string;
    progress?: number;
    size?: 'md' | 'inherit';
}) {
    return (
        <div data-slot="form-heading" className="flex items-center gap-2.5">
            <b className={size === 'inherit' ? 'font-semibold' : 'text-md font-semibold'}>
                {t(title)}
            </b>
            <span className="text-xs text-muted-foreground">{t(detail)}</span>
            {progress === undefined ? null : (
                <span
                    role="progressbar"
                    aria-label={t(title)}
                    aria-valuenow={progress}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="ms-auto h-1.5 w-[90px] overflow-hidden rounded-full bg-secondary"
                >
                    <span
                        className="block h-full rounded-full bg-primary"
                        style={{ width: `${progress}%` }}
                    />
                </span>
            )}
        </div>
    );
}

function FormGroup({ children }: Children) {
    return (
        <div
            data-slot="form-group"
            className="grid gap-2 border-t border-border pt-3 first:border-t-0 first:pt-0"
        >
            {t(children)}
        </div>
    );
}

function ItemCard({ children }: Children) {
    return (
        <div className="grid gap-2 rounded-lg border border-border bg-background p-2.5">
            {t(children)}
        </div>
    );
}

function ItemHead({ children }: Children) {
    return <div className="flex h-7 items-center justify-between font-medium">{t(children)}</div>;
}

export { ItemCard, ItemHead, ColumnLabel, FieldGrid, FormField, FormGroup, FormHeading };
