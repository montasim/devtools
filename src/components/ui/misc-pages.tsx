import {
    Alert02Icon,
    ArrowDown01Icon,
    ArrowUp01Icon,
    ComputerTerminal01Icon,
    LeftToRightListBulletIcon,
    Link01Icon,
    Tick02Icon,
    Mail01Icon,
    RefreshIcon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

type Children = { children: ReactNode };

function PlainPageBody({ children }: Children) {
    return <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card">{children}</div>;
}

function BareTopBar({ children }: { children?: ReactNode }) {
    return (
        <header className="flex h-12 flex-none items-center gap-2 border-b border-border bg-card px-3.5">
            <span className="grid size-[26px] flex-none place-items-center rounded-lg bg-primary text-primary-foreground">
                <HugeiconsIcon icon={ComputerTerminal01Icon} className="size-[17px]" />
            </span>
            <b className="font-semibold">DevTools</b>
            <span aria-hidden className="flex-1" />
            {children}
        </header>
    );
}

function FaultCentre({ children }: Children) {
    return (
        <div className="flex flex-1 items-center justify-center bg-background p-5">{children}</div>
    );
}

function FaultCard({ wide, children }: { wide?: boolean } & Children) {
    return (
        <div
            role="alert"
            className={cn(
                'flex flex-col gap-3 rounded-[10px] border border-border bg-card p-[22px]',
                wide ? 'w-[min(480px,100%)]' : 'w-[min(460px,100%)]',
            )}
        >
            <span className="grid size-10 flex-none place-items-center rounded-lg bg-[#fdecea] text-[#b42318]">
                <HugeiconsIcon icon={Alert02Icon} className="size-[17px]" />
            </span>
            {children}
        </div>
    );
}

function FaultTitle({ children }: Children) {
    return <h1 className="m-0 text-[18px] font-semibold">{children}</h1>;
}

function FaultText({ children }: Children) {
    return <span className="text-base text-muted-foreground">{children}</span>;
}

function FaultStrong({ children }: Children) {
    return <b className="font-semibold text-foreground">{children}</b>;
}

function FaultDetails({
    open,
    lines,
    children,
}: {
    open?: boolean;
    lines: string[];
    children?: ReactNode;
}) {
    return (
        <details open={open} className="grid gap-2 text-sm">
            <summary className="cursor-pointer text-muted-foreground">Error details</summary>
            <div className="font-mono text-[11.5px] leading-[1.75] break-words whitespace-pre-wrap text-foreground">
                {lines.join('\n')}
            </div>
            {children ? <span className="flex gap-2">{children}</span> : null}
        </details>
    );
}

function FaultNote({ children }: Children) {
    return <span className="text-xs text-muted-foreground">{children}</span>;
}

function FaultLink({ children, onClick }: { onClick?: () => void } & Children) {
    return (
        <button type="button" onClick={onClick} className="tap-area cursor-pointer underline">
            {children}
        </button>
    );
}

function NotFoundColumn({ compact, children }: { compact?: boolean } & Children) {
    return (
        <div className="flex flex-1 justify-center overflow-hidden bg-card">
            <div
                className={cn(
                    'grid w-[min(620px,100%)] content-start gap-4',
                    compact ? 'px-5 py-6' : 'px-5 py-16',
                )}
            >
                {children}
            </div>
        </div>
    );
}

function NotFoundTitle({ compact, children }: { compact?: boolean } & Children) {
    return (
        <h1
            className={cn(
                'm-0 font-semibold tracking-[-0.02em]',
                compact ? 'text-[24px]' : 'text-[30px]',
            )}
        >
            {children}
        </h1>
    );
}

function NotFoundAddress({ children }: Children) {
    return (
        <code className="rounded-[5px] bg-secondary px-1.5 py-px font-[monospace] text-base text-foreground">
            {children}
        </code>
    );
}

function FaultLabel({ children }: Children) {
    return (
        <span className="text-label font-semibold tracking-[0.04em] text-muted-foreground uppercase">
            {children}
        </span>
    );
}

function KeyHint({ children }: Children) {
    return (
        <kbd className="rounded-sm border border-border-strong px-1.5 py-px font-sans text-2xs leading-[14px] text-muted-foreground phone:hidden">
            {children}
        </kbd>
    );
}

function SuggestionList({ children }: Children) {
    return (
        <div className="flex flex-col rounded-[10px] border border-border bg-card p-1">
            {children}
        </div>
    );
}

function SuggestionRow({
    icon,
    title,
    detail,
    selected,
    shortcut,
    onSelect,
}: {
    icon: IconSvgElement;
    title: string;
    detail: string;
    selected?: boolean;
    shortcut?: string;
    onSelect?: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                'flex w-full cursor-pointer items-center gap-2.5 rounded-lg p-2 text-left hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary',
                selected && 'bg-primary-soft',
            )}
        >
            <HugeiconsIcon icon={icon} className="size-[17px] flex-none" />
            <span className="min-w-0 flex-1">
                <b className="font-medium">{title}</b>{' '}
                <span className="text-muted-foreground">{detail}</span>
            </span>
            {shortcut ? <KeyHint>{shortcut}</KeyHint> : null}
        </button>
    );
}

function SearchEcho({ query, onClick }: { query: string; onClick?: () => void }) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="flex h-11 w-full cursor-pointer items-center gap-2 rounded-xl border border-border-strong bg-card pr-1.5 pl-3.5 text-left text-foreground focus-visible:outline-2 focus-visible:outline-primary"
        >
            <HugeiconsIcon icon={Search01Icon} className="size-[17px] flex-none" />
            <span className="flex-1">{query}</span>
            <KeyHint>⌘K</KeyHint>
        </button>
    );
}

function UpdateNotice({
    title,
    detail,
    progress,
}: {
    title: string;
    detail: string;
    progress: number;
}) {
    return (
        <div
            role="status"
            className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground"
        >
            <span className="text-[28px] leading-[1.4] text-primary">
                <HugeiconsIcon
                    icon={RefreshIcon}
                    className="inline-block size-[17px] align-[-2.55px]"
                />
            </span>
            <b className="text-lg font-semibold text-foreground">{title}</b>
            <span className="max-w-[360px]">{detail}</span>
            <span className="mt-1.5 h-1.5 w-[200px] overflow-hidden rounded-[3px] bg-secondary">
                <span
                    className="block h-full rounded-[3px] bg-primary"
                    style={{ width: `${progress}%` }}
                />
            </span>
        </div>
    );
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
            aria-label="Contents"
            onClick={onClick}
            className="relative flex w-full flex-none cursor-pointer items-center gap-2 border-b border-border bg-card px-5 py-2.5 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
            <span className="absolute -bottom-px left-0 h-0.5 w-full overflow-hidden bg-secondary">
                <span
                    className="block h-full rounded-[3px] bg-primary"
                    style={{ width: `${progress}%` }}
                />
            </span>
            <HugeiconsIcon icon={LeftToRightListBulletIcon} className="size-[17px] flex-none" />
            <span className="min-w-0 flex-1 truncate">
                <span className="text-muted-foreground">{position} · </span>
                {title}
            </span>
            <HugeiconsIcon
                icon={open ? ArrowUp01Icon : ArrowDown01Icon}
                className="size-[17px] flex-none"
            />
        </button>
    );
}

function LegalBody({ children }: Children) {
    return <div className="relative flex min-h-0 flex-1">{children}</div>;
}

function LegalContents({ children }: Children) {
    return (
        <nav className="grid w-[250px] flex-none content-start gap-1 border-r border-border px-3 pt-7 pb-[18px]">
            {children}
        </nav>
    );
}

function LegalContentsLabel({ children }: Children) {
    return (
        <span className="mt-4 mb-1 text-label font-semibold tracking-[0.04em] text-muted-foreground uppercase">
            {children}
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
                'flex cursor-pointer items-baseline gap-2.5 rounded-[7px] px-2 py-[5px] text-left text-sm leading-[1.35] text-muted-foreground outline-none hover:bg-secondary hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring',
                state === 'current' && 'bg-primary-soft font-semibold text-primary-text',
            )}
        >
            <span
                className={cn('min-w-3 text-2xs font-semibold', state === 'read' && 'text-primary')}
            >
                {number}
            </span>
            {title}
        </button>
    );
}

function LegalContentsMenu({ children }: Children) {
    return (
        <div className="absolute inset-x-0 top-0 z-5 grid gap-0.5 border-b border-border bg-card px-2.5 py-2 shadow-[0_16px_30px_-16px_rgb(0_0_0/0.35)]">
            {children}
        </div>
    );
}

function LegalHelpCard({ onContact }: { onContact?: () => void }) {
    return (
        <div className="mt-4 flex flex-col gap-2 rounded-[10px] border border-border bg-card p-3">
            <b className="text-sm font-semibold">Questions?</b>
            <span className="text-xs text-muted-foreground">
                Ask the maintainer about privacy, the terms or abuse.
            </span>
            <Button size="sm" className="text-muted-foreground" onClick={onContact}>
                <HugeiconsIcon icon={Mail01Icon} />
                Contact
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
                {children}
            </article>,
        );
    return (
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="flex flex-none [scrollbar-gutter:stable] justify-center overflow-y-hidden">
                <div className={cn(column, 'px-5 pt-8')}>{header}</div>
            </div>
            {scroller(<article className={cn(column, 'px-5 pt-[18px] pb-8')}>{children}</article>)}
        </div>
    );
}

function LegalCallout({ icon, children }: { icon: IconSvgElement } & Children) {
    return (
        <div className="flex items-start gap-2.5 rounded-[10px] border border-border bg-secondary px-3 py-2.5 text-sm">
            <HugeiconsIcon icon={icon} className="size-[17px] flex-none" />
            <span>{children}</span>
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
                {title}
            </h1>
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>Updated {updated}</span>
                <span>·</span>
                <span>{minutes} min read</span>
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
                    <b className="font-semibold">{item.title}</b>
                    <span className="text-xs text-muted-foreground">{item.detail}</span>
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
            aria-label={copied ? `Link to ${title} copied` : `Copy link to ${title}`}
            title={copied ? 'Link copied' : 'Copy link to this section'}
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
                    {title}
                </h2>
                <SectionLinkButton id={id} title={title} />
            </div>
            <div className="rounded-lg bg-secondary px-3 py-2 text-base">
                <b className="font-semibold">In short:</b> {summary}
            </div>
            <div className="grid gap-2.5 text-[13.5px] leading-[1.6] text-muted-foreground">
                {children}
            </div>
        </section>
    );
}

function LegalParagraph({ children }: Children) {
    return <p className="m-0">{children}</p>;
}

function LegalSubheading({ children }: Children) {
    return <h3 className="m-0 mt-1 text-sm font-semibold text-foreground">{children}</h3>;
}

function LegalList({ children }: Children) {
    return <ul className="m-0 grid list-disc gap-1.5 pl-5">{children}</ul>;
}

function LegalListItem({ children }: Children) {
    return <li>{children}</li>;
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
            {children}
        </a>
    );
}

export {
    BareTopBar,
    FaultCard,
    FaultCentre,
    FaultDetails,
    FaultLabel,
    FaultLink,
    FaultNote,
    FaultStrong,
    FaultText,
    FaultTitle,
    KeyHint,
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
    NotFoundAddress,
    NotFoundColumn,
    NotFoundTitle,
    PlainPageBody,
    SearchEcho,
    SuggestionList,
    SuggestionRow,
    UpdateNotice,
};
