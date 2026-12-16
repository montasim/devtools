import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

type Children = { children: ReactNode };

const explorerVariants = cva(
    'flex-none overflow-auto border-r border-border bg-secondary py-1.5 text-[12.5px]',
    {
        variants: { size: { md: 'w-[180px]', sm: 'w-[150px]' } },
        defaultVariants: { size: 'md' },
    },
);

function Explorer({ size, children }: VariantProps<typeof explorerVariants> & Children) {
    return (
        <nav aria-label="Explorer" className={explorerVariants({ size })}>
            {children}
        </nav>
    );
}

function ExplorerHeading({ children }: Children) {
    return (
        <div className="px-3 pt-3 pb-1 text-2xs font-semibold tracking-[0.06em] text-muted-foreground uppercase first:pt-1">
            {children}
        </div>
    );
}

function ExplorerFile({
    color,
    active,
    modified,
    onClick,
    children,
}: { color: string; active?: boolean; modified?: boolean; onClick?: () => void } & Children) {
    return (
        <button
            type="button"
            aria-current={active ? 'true' : undefined}
            onClick={onClick}
            className={cn(
                'flex w-full cursor-pointer items-center gap-2 px-3 py-[5px] text-left',
                active && 'bg-primary-soft font-semibold text-primary-text',
            )}
        >
            <span aria-hidden className="size-2 rounded-[2px]" style={{ background: color }} />
            {children}
            {modified ? (
                <span aria-label="Unsaved" className="ml-auto size-[7px] rounded-full bg-current" />
            ) : null}
        </button>
    );
}

function ExplorerItem({ children }: Children) {
    return <div className="px-3 py-[3px] text-muted-foreground">{children}</div>;
}

function EditorColumn({ children }: Children) {
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>;
}

function EditorTabs({ children }: Children) {
    return (
        <div
            role="tablist"
            className="flex flex-none overflow-hidden border-b border-border bg-secondary text-[12.5px]"
        >
            {children}
        </div>
    );
}

function EditorTab({
    active,
    onClick,
    children,
}: { active?: boolean; onClick?: () => void } & Children) {
    return (
        <button
            type="button"
            role="tab"
            aria-selected={active}
            onClick={onClick}
            className={cn(
                'cursor-pointer border-r border-border px-3.5 py-[7px] whitespace-nowrap',
                active
                    ? 'bg-card font-semibold shadow-[inset_0_2px_0_var(--primary)]'
                    : 'text-muted-foreground',
            )}
        >
            {children}
        </button>
    );
}

function EditorPath({ children }: Children) {
    return (
        <div className="flex-none border-b border-border px-3 py-1 text-[11.5px] text-muted-foreground">
            {children}
        </div>
    );
}

function EditorBody({ children }: Children) {
    return <div className="relative flex min-h-0 flex-1 pt-2">{children}</div>;
}

function EditorText({ children }: Children) {
    return <div className="min-w-0 flex-1 overflow-hidden px-3">{children}</div>;
}

const MINIMAP = {
    backgroundImage:
        'repeating-linear-gradient(var(--card) 0 3px, transparent 3px 6px), linear-gradient(90deg, var(--border-strong) 60%, transparent 60%)',
    backgroundSize: '100% 6px, 30px 100%',
    backgroundRepeat: 'repeat, no-repeat',
    backgroundPosition: '0 0, 6px 0',
};

function Minimap() {
    return (
        <div
            aria-hidden
            className="w-11 flex-none border-l border-border opacity-70"
            style={MINIMAP}
        />
    );
}

function Completions({ children }: Children) {
    return (
        <div
            role="listbox"
            aria-label="Suggestions"
            className="absolute top-[118px] left-[170px] w-[220px] overflow-hidden rounded-lg border border-border-strong bg-card text-xs shadow-[0_8px_20px_-8px_rgb(0_0_0/0.3)]"
        >
            {children}
        </div>
    );
}

function Completion({
    detail,
    active,
    children,
}: { detail?: string; active?: boolean } & Children) {
    return (
        <div
            role="option"
            aria-selected={active}
            className={cn(
                'flex px-2.5 py-[5px]',
                active && 'bg-primary-soft font-semibold text-primary-text',
            )}
        >
            {children}
            {detail ? (
                <span className="ml-auto font-normal text-muted-foreground">{detail}</span>
            ) : null}
        </div>
    );
}

const previewVariants = cva('flex min-w-0 flex-col', {
    variants: {
        width: { desktop: 'w-2/5 flex-none', tablet: 'w-[42%] flex-none', phone: 'flex-1' },
    },
    defaultVariants: { width: 'desktop' },
});

function LivePreview({
    width,
    toolbar,
    children,
}: { toolbar: ReactNode } & VariantProps<typeof previewVariants> & Children) {
    return (
        <section aria-label="Preview" className={previewVariants({ width })}>
            <div className="flex flex-none items-center gap-1.5 border-b border-border bg-secondary px-2.5 py-1.5 text-xs text-muted-foreground">
                {toolbar}
            </div>
            <div className="flex flex-1 items-center justify-center bg-white">{children}</div>
        </section>
    );
}

function AddressBar({ children }: Children) {
    return (
        <span className="flex h-6 flex-1 items-center rounded-lg border border-border-strong bg-card px-[9px] text-sm text-foreground">
            {children}
        </span>
    );
}

function SampleButton({ children }: Children) {
    return (
        <span className="rounded-lg bg-[#21804f] px-4 py-2.5 font-semibold text-white">
            {children}
        </span>
    );
}

function OutputPanel({
    tabs,
    actions,
    children,
}: { tabs: ReactNode; actions?: ReactNode } & Children) {
    return (
        <section className="flex h-[120px] flex-none flex-col border-t border-border bg-card">
            <div className="flex items-center gap-[18px] border-b border-border px-3 py-1.5 text-[11.5px] font-semibold text-muted-foreground">
                {tabs}
                <span className="flex-1" />
                {actions}
            </div>
            <div className="grid gap-0.5 overflow-auto px-3 py-1.5">{children}</div>
        </section>
    );
}

function OutputTab({ active, children }: { active?: boolean } & Children) {
    return (
        <span className={cn(active && 'text-foreground shadow-[inset_0_-2px_0_var(--primary)]')}>
            {children}
        </span>
    );
}

function ConsoleLine({ source, children }: { source: string } & Children) {
    return (
        <span className="flex border-b border-border font-mono text-xs leading-[1.75]">
            {children}
            <span className="ml-auto text-muted-foreground">{source}</span>
        </span>
    );
}

function ToolbarIcon({ icon, label }: { icon: IconSvgElement; label: string }) {
    return <HugeiconsIcon icon={icon} aria-label={label} className="size-[17px] flex-none" />;
}

export {
    AddressBar,
    Completion,
    Completions,
    ConsoleLine,
    EditorBody,
    EditorColumn,
    EditorPath,
    EditorTab,
    EditorTabs,
    EditorText,
    Explorer,
    ExplorerFile,
    ExplorerHeading,
    ExplorerItem,
    LivePreview,
    Minimap,
    OutputPanel,
    OutputTab,
    SampleButton,
    ToolbarIcon,
};
