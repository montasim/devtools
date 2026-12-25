import {
    Cancel01Icon,
    Copy01Icon,
    LinkSquare02Icon,
    PinIcon,
    Tick02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

type SampleLook = { family?: string; size: number; weight: number };

function sampleStyle({ family, size, weight }: SampleLook) {
    return {
        fontFamily: family ? `'${family}', system-ui, sans-serif` : undefined,
        fontSize: size,
        fontWeight: weight,
        fontSynthesis: 'none',
    } as const;
}

function FontGallery({ children }: Children) {
    return (
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-x-hidden overflow-y-auto bg-canvas p-5">
            {t(children)}
        </div>
    );
}

function FontGrid({ children }: Children) {
    return (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,320px),1fr))] gap-3">
            {t(children)}
        </div>
    );
}

function FontCard({
    name,
    bangla,
    family,
    maker,
    badges,
    goodFor,
    actions,
    children,
}: {
    name: string;
    bangla: string;
    family?: string;
    maker: string;
    badges: ReactNode;
    goodFor: string;
    actions: ReactNode;
} & Children) {
    return (
        <article className="flex min-w-0 flex-col gap-3 rounded-xl border border-border bg-card p-4">
            <header className="flex min-w-0 flex-col gap-1.5">
                <div className="flex min-w-0 flex-wrap items-baseline gap-x-2 gap-y-0.5">
                    <h3 className="text-base font-semibold text-foreground">{name}</h3>
                    <span
                        className="text-base text-muted-foreground"
                        style={sampleStyle({ family, size: 15, weight: 400 })}
                    >
                        {bangla}
                    </span>
                </div>
                <p className="m-0 text-xs text-muted-foreground">{maker}</p>
                <div className="flex flex-wrap gap-1.5">{badges}</div>
            </header>
            <div className="min-h-[72px] flex-1 [overflow-wrap:anywhere]">{t(children)}</div>
            <p className="m-0 text-xs text-muted-foreground">
                <b className="font-semibold text-foreground">{t('Good for')}</b> {t(goodFor)}
            </p>
            <div className="flex flex-wrap items-center gap-2">{actions}</div>
        </article>
    );
}

function FontSample({ family, size, weight, children }: SampleLook & Children) {
    return (
        <p
            className="m-0 leading-[1.6] text-foreground transition-[font-size] duration-150"
            style={sampleStyle({ family, size, weight })}
        >
            {t(children)}
        </p>
    );
}

function FontMissing({ href, publisher }: { href?: string; publisher: string }) {
    return (
        <div className="flex h-full flex-col items-start justify-center gap-1.5 rounded-lg border border-dashed border-border-strong bg-secondary px-3 py-2.5 text-sm text-muted-foreground">
            <b className="font-semibold text-foreground">{t('Not installed on this device')}</b>
            <span>{t('Install it, then reload this page to preview it.')}</span>
            {href ? (
                <a
                    href={href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="tap-area text-primary-text underline-offset-2 hover:underline"
                >
                    {t('Get it from')} {publisher}
                </a>
            ) : null}
        </div>
    );
}

function CopyCssButton({ onCopy }: { onCopy: () => Promise<void> }) {
    const [result, setResult] = useState<'idle' | 'copied' | 'blocked'>('idle');
    useEffect(() => {
        if (result === 'idle') return;
        const timer = setTimeout(() => setResult('idle'), 1600);
        return () => clearTimeout(timer);
    }, [result]);
    return (
        <Button
            size="sm"
            aria-live="polite"
            onClick={() =>
                void onCopy().then(
                    () => setResult('copied'),
                    () => setResult('blocked'),
                )
            }
        >
            <HugeiconsIcon
                icon={
                    result === 'copied'
                        ? Tick02Icon
                        : result === 'blocked'
                          ? Cancel01Icon
                          : Copy01Icon
                }
            />
            {result === 'copied'
                ? t('Copied')
                : result === 'blocked'
                  ? t('Copy blocked')
                  : t('Copy CSS')}
        </Button>
    );
}

function SourceLinkButton({ href, label }: { href: string; label: string }) {
    return (
        <Button size="sm" asChild>
            <a href={href} target="_blank" rel="noopener noreferrer" aria-label={t(label)}>
                <HugeiconsIcon icon={LinkSquare02Icon} />
                {t('Source')}
            </a>
        </Button>
    );
}

function CompareToggle({
    pinned,
    full,
    onToggle,
}: {
    pinned: boolean;
    full: boolean;
    onToggle: () => void;
}) {
    return (
        <Button
            size="sm"
            aria-pressed={pinned}
            disabled={full && !pinned}
            title={full && !pinned ? t('Compare holds 3 fonts. Unpin one first.') : undefined}
            onClick={onToggle}
        >
            <HugeiconsIcon icon={pinned ? Tick02Icon : PinIcon} />
            {pinned ? t('Comparing') : t('Compare')}
        </Button>
    );
}

function CompareStrip({
    count,
    onClear,
    children,
}: { count: number; onClear: () => void } & Children) {
    return (
        <section
            aria-label={t('Compare fonts')}
            className="flex shrink-0 flex-col gap-2.5 rounded-xl border border-primary/40 bg-primary-soft/40 p-3"
        >
            <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-foreground">
                    {t('Comparing')} {count} {t('of 3')}
                </h3>
                <Button size="sm" variant="ghost" onClick={onClear}>
                    {t('Clear')}
                </Button>
            </div>
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,220px),1fr))] gap-2.5">
                {t(children)}
            </div>
        </section>
    );
}

function CompareItem({
    name,
    onRemove,
    children,
}: { name: string; onRemove: () => void } & Children) {
    return (
        <div className="flex min-w-0 flex-col gap-1.5 rounded-lg border border-border bg-card p-3 [overflow-wrap:anywhere]">
            <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-muted-foreground">{name}</span>
                <Button
                    size="icon"
                    variant="ghost"
                    aria-label={t('Remove {{a}}', { a: name })}
                    onClick={onRemove}
                >
                    <HugeiconsIcon icon={Cancel01Icon} />
                </Button>
            </div>
            {t(children)}
        </div>
    );
}

export {
    CompareItem,
    CompareStrip,
    CompareToggle,
    CopyCssButton,
    FontCard,
    FontGallery,
    FontGrid,
    FontMissing,
    FontSample,
    SourceLinkButton,
};
