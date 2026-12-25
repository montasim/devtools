import {
    ArrowDown01Icon,
    ArrowUp01Icon,
    ComputerTerminal01Icon,
    LeftToRightListBulletIcon,
    Link01Icon,
    Tick02Icon,
    Mail01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

function PlainPageBody({ children }: Children) {
    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card">{t(children)}</div>
    );
}

function BareTopBar({ children }: { children?: ReactNode }) {
    return (
        <header className="flex h-12 flex-none items-center gap-2 border-b border-border bg-card px-3.5">
            <span className="grid size-[26px] flex-none place-items-center rounded-lg bg-primary text-primary-foreground">
                <HugeiconsIcon icon={ComputerTerminal01Icon} className="size-[17px]" />
            </span>
            <b className="font-semibold">{t('DevTools')}</b>
            <span aria-hidden className="flex-1" />
            {t(children)}
        </header>
    );
}

function FaultStrong({ children }: Children) {
    return <b className="font-semibold text-foreground">{t(children)}</b>;
}

function LegalProgress({ value }: { value: number }) {
    return (
        <div className="h-[3px] flex-none bg-secondary">
            <span className="block h-full bg-primary" style={{ width: `${value}%` }} />
        </div>
    );
}

function LegalPhoneBar({
    position,
    title,
    open,
    progress,
    onClick,
}: {
    position: string;
    title: string;
    open?: boolean;
    progress: number;
    onClick?: () => void;
}) {
    return (
        <button
            type="button"
            aria-expanded={open}
            aria-label={t('Contents')}
            onClick={onClick}
            className="relative flex w-full flex-none cursor-pointer items-center gap-2 border-b border-border bg-card px-5 py-2.5 text-start text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
            <span className="absolute start-0 -bottom-px h-0.5 w-full overflow-hidden bg-secondary">
                <span
                    className="block h-full rounded-[3px] bg-primary"
                    style={{ width: `${progress}%` }}
                />
            </span>
            <HugeiconsIcon icon={LeftToRightListBulletIcon} className="size-[17px] flex-none" />
            <span className="min-w-0 flex-1 truncate">
                <span className="text-muted-foreground">{position} · </span>
                {t(title)}
            </span>
            <HugeiconsIcon
                icon={open ? ArrowUp01Icon : ArrowDown01Icon}
                className="size-[17px] flex-none"
            />
        </button>
    );
}

function LegalBody({ children }: Children) {
    return <div className="relative flex min-h-0 flex-1">{t(children)}</div>;
}

function LegalContents({ children }: Children) {
    return (
        <nav className="grid w-[250px] flex-none content-start gap-1 border-e border-border px-3 pt-7 pb-[18px]">
            {t(children)}
        </nav>
    );
}

function LegalContentsLabel({ children }: Children) {
    return (
        <span className="mt-4 mb-1 text-label font-semibold tracking-[0.04em] text-muted-foreground uppercase">
            {t(children)}
        </span>
    );
}

function LegalContentsRow({
    number,
    title,
    state,
    onClick,
}: {
    number: number;
    title: string;
    state?: 'current' | 'read';
    onClick?: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            aria-current={state === 'current' ? 'location' : undefined}
            className={cn(
                'flex cursor-pointer items-baseline gap-2.5 rounded-[7px] px-2 py-[5px] text-start text-sm leading-[1.35] text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                state === 'current' && 'bg-primary-soft font-semibold text-primary-text',
            )}
        >
            <span
                className={cn('min-w-3 text-2xs font-semibold', state === 'read' && 'text-primary')}
            >
                {number}
            </span>
            {t(title)}
        </button>
    );
}

function LegalContentsMenu({ children }: Children) {
    return (
        <div className="absolute inset-x-0 top-0 z-5 grid gap-0.5 border-b border-border bg-card px-2.5 py-2 shadow-[0_16px_30px_-16px_rgb(0_0_0/0.35)] motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:slide-in-from-top-2">
            {t(children)}
        </div>
    );
}

function LegalHelpCard({ onContact }: { onContact?: () => void }) {
    return (
        <div className="mt-4 flex flex-col gap-2 rounded-[10px] border border-border bg-card p-3">
            <b className="text-sm font-semibold">{t('Questions?')}</b>
            <span className="text-xs text-muted-foreground">
                {t('Ask the maintainer about privacy, the terms or abuse.')}
            </span>
            <Button size="sm" className="text-muted-foreground" onClick={onContact}>
                <HugeiconsIcon icon={Mail01Icon} />
                {t('Contact')}
            </Button>
        </div>
    );
}

function LegalArticle({
    compact,
    header,
    onScroll,
    children,
}: {
    compact?: boolean;
    header: ReactNode;
    onScroll?: (progress: number, top: number) => void;
} & Children) {
    const column = 'grid w-[min(700px,100%)] content-start gap-[18px]';
    const scroller = (body: ReactNode) => (
        <div
            data-slot="legal-scroll"
            className="flex min-h-0 min-w-0 flex-1 [scrollbar-gutter:stable] justify-center overflow-y-auto scroll-smooth"
            onScroll={(event) => {
                const box = event.currentTarget;
                const room = box.scrollHeight - box.clientHeight;
                onScroll?.(room > 0 ? (box.scrollTop / room) * 100 : 100, box.scrollTop);
            }}
        >
            {body}
        </div>
    );
    if (compact)
        return scroller(
            <article className={cn(column, 'p-5')}>
                {header}
                {t(children)}
            </article>,
        );
    return (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex flex-none [scrollbar-gutter:stable] justify-center overflow-y-hidden">
                <div className={cn(column, 'px-5 pt-8')}>{header}</div>
            </div>
            {scroller(
                <article className={cn(column, 'px-5 pt-[18px] pb-8')}>{t(children)}</article>,
            )}
        </div>
    );
}

function LegalCallout({ icon, children }: { icon: IconSvgElement } & Children) {
    return (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-border bg-secondary px-3 py-2.5 text-sm">
            <HugeiconsIcon icon={icon} className="size-[17px] flex-none" />
            <span>{t(children)}</span>
        </div>
    );
}

function LegalHeader({
    title,
    compact,
    switcher,
    actions,
    updated,
    minutes,
}: {
    title: string;
    updated: string;
    minutes: number;
    compact?: boolean;
    switcher?: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <header className="grid gap-2.5 border-b border-border pb-[18px]">
            {switcher}
            <h1
                className={cn(
                    'm-0 font-semibold tracking-[-0.02em]',
                    compact ? 'text-[26px]' : 'text-[34px]',
                )}
            >
                {t(title)}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>
                    {t('Updated')} {updated}
                </span>
                <span>·</span>
                <span>
                    {minutes} {t('min read')}
                </span>
                <span aria-hidden className="flex-1" />
                {actions}
            </div>
        </header>
    );
}

function LegalGlance({
    items,
}: {
    items: { icon: IconSvgElement; title: string; detail: string }[];
}) {
    return (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(140px,1fr))] gap-2.5">
            {items.map((item) => (
                <div
                    key={item.title}
                    className="grid content-start gap-1.5 rounded-[10px] border border-border bg-background p-3"
                >
                    <span className="inline-flex size-[30px] flex-none items-center justify-center rounded-lg bg-primary-soft text-primary-text">
                        <HugeiconsIcon icon={item.icon} className="size-[17px]" />
                    </span>
                    <b className="font-semibold">{t(item.title)}</b>
                    <span className="text-xs text-muted-foreground">{t(item.detail)}</span>
                </div>
            ))}
        </div>
    );
}

function SectionLinkButton({ id, title }: { id: string; title: string }) {
    const [copied, setCopied] = useState(false);
    return (
        <Button
            variant="ghost"
            size="mini"
            className="self-center text-muted-foreground"
            aria-label={
                copied
                    ? t('Link to {{a}} copied', { a: title })
                    : t('Copy link to {{a}}', { a: title })
            }
            title={copied ? t('Link copied') : t('Copy link to this section')}
            onClick={() => {
                const url = new URL(window.location.href);
                url.hash = id;
                void navigator.clipboard.writeText(url.toString()).then(() => {
                    window.history.replaceState(null, '', url);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1600);
                });
            }}
        >
            <HugeiconsIcon icon={copied ? Tick02Icon : Link01Icon} />
        </Button>
    );
}

function LegalSection({
    number,
    title,
    summary,
    compact,
    highlight,
    id,
    children,
}: {
    id: string;
    number: number;
    title: string;
    summary: string;
    compact?: boolean;
    highlight?: boolean;
} & Children) {
    return (
        <section
            id={id}
            className={cn(
                'grid scroll-mt-4 gap-2',
                highlight
                    ? '-mx-3 rounded-[10px] bg-[color-mix(in_srgb,var(--primary-soft)_55%,transparent)] p-3'
                    : 'py-1',
            )}
        >
            <div className="flex items-baseline gap-2.5">
                <span className="min-w-3.5 text-xs font-bold text-primary">{number}</span>
                <h2 className={cn('m-0 font-semibold', compact ? 'text-[17px]' : 'text-[19px]')}>
                    {t(title)}
                </h2>
                <SectionLinkButton id={id} title={title} />
            </div>
            <div className="rounded-lg bg-secondary px-3 py-2 text-base">
                <b className="font-semibold">{t('In short:')}</b> {t(summary)}
            </div>
            <div className="grid gap-2.5 text-[13.5px] leading-[1.6] text-muted-foreground">
                {t(children)}
            </div>
        </section>
    );
}

function LegalParagraph({ children }: Children) {
    return <p className="m-0">{t(children)}</p>;
}

function LegalSubheading({ children }: Children) {
    return <h3 className="m-0 mt-1 text-sm font-semibold text-foreground">{t(children)}</h3>;
}

function LegalList({ children }: Children) {
    return <ul className="m-0 grid list-disc gap-1.5 ps-5">{t(children)}</ul>;
}

function LegalListItem({ children }: Children) {
    return <li>{t(children)}</li>;
}

function LegalLink({ href, children }: { href: string } & Children) {
    const external = /^https?:/.test(href);
    return (
        <a
            href={href}
            target={external ? '_blank' : undefined}
            rel={external ? 'noreferrer' : undefined}
            className="font-medium text-primary-text underline underline-offset-2"
        >
            {t(children)}
        </a>
    );
}

export {
    BareTopBar,
    FaultStrong,
    LegalArticle,
    LegalBody,
    LegalCallout,
    LegalContents,
    LegalContentsLabel,
    LegalContentsMenu,
    LegalContentsRow,
    LegalGlance,
    LegalHeader,
    LegalHelpCard,
    LegalLink,
    LegalList,
    LegalListItem,
    LegalParagraph,
    LegalSubheading,
    LegalPhoneBar,
    LegalProgress,
    LegalSection,
    PlainPageBody,
};
