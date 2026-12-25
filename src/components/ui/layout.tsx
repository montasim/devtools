import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

const gap = { 1: 'gap-1', 2: 'gap-2', 3: 'gap-3', 4: 'gap-4', 6: 'gap-6', 8: 'gap-8' };

const stackVariants = cva('flex flex-col', {
    variants: { gap, align: { stretch: 'items-stretch', start: 'items-start' } },
    defaultVariants: { gap: 4, align: 'stretch' },
});

function Stack({
    gap,
    align,
    children,
}: VariantProps<typeof stackVariants> & { children: ReactNode }) {
    return <div className={cn(stackVariants({ gap, align }))}>{t(children)}</div>;
}

const rowVariants = cva('flex flex-wrap items-center', {
    variants: { gap },
    defaultVariants: { gap: 2 },
});

function Row({ gap, children }: VariantProps<typeof rowVariants> & { children: ReactNode }) {
    return <div className={cn(rowVariants({ gap }))}>{t(children)}</div>;
}

function Page({ children }: { children: ReactNode }) {
    return (
        <main className="mx-auto flex w-full max-w-[1240px] flex-col gap-8 px-[max(4vw,16px)] py-10">
            {t(children)}
        </main>
    );
}

function Panel({ children }: { children: ReactNode }) {
    return (
        <section className="flex flex-col gap-4 rounded-xl border border-border bg-card px-[18px] py-4">
            {t(children)}
        </section>
    );
}

const previewFrameVariants = cva(
    'mx-auto my-0 overflow-hidden rounded-2xl border border-border-strong bg-background',
    {
        variants: {
            width: {
                phone: 'h-[760px] w-[390px] max-w-full',
                tablet: 'h-[700px] w-[820px] max-w-full',
                desktop: 'h-[640px] w-full',
            },
        },
        defaultVariants: { width: 'desktop' },
    },
);

function PreviewFrame({
    label,
    width,
    children,
}: { label: string; children: ReactNode } & VariantProps<typeof previewFrameVariants>) {
    return (
        <figure aria-label={t(label)} className={cn(previewFrameVariants({ width }))}>
            {children}
        </figure>
    );
}

export { Page, Panel, PreviewFrame, Row, Stack };
