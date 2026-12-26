import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode, Ref } from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

function ExplorerFile({
    color,
    active,
    onClick,
    children,
}: { color: string; active?: boolean; onClick?: () => void } & Children) {
    return (
        <button
            type="button"
            aria-current={active ? 'true' : undefined}
            onClick={onClick}
            className={cn(
                '-mx-2 flex cursor-pointer items-center gap-2 rounded-md px-2 py-[5px] text-start',
                active && 'bg-primary-soft font-semibold text-primary-text',
            )}
        >
            <span aria-hidden className="size-2 rounded-[2px]" style={{ background: color }} />
            {t(children)}
        </button>
    );
}

function ExplorerItem({ onClick, children }: { onClick?: () => void } & Children) {
    return onClick ? (
        <button
            type="button"
            onClick={onClick}
            className="-mx-2 cursor-pointer truncate rounded-md px-2 py-0.5 text-start text-muted-foreground hover:bg-secondary hover:text-foreground"
        >
            {t(children)}
        </button>
    ) : (
        <div className="break-words text-muted-foreground">{t(children)}</div>
    );
}

function EditorColumn({ children }: Children) {
    return <div className="flex min-h-0 min-w-0 flex-1 flex-col">{children}</div>;
}

function EditorTabs({ label = 'Open files', children }: { label?: string } & Children) {
    return (
        <div
            role="tablist"
            aria-label={t(label)}
            className="flex min-h-[34px] flex-none overflow-x-auto border-b border-border bg-secondary text-[12.5px] phone:min-h-11"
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
            aria-selected={Boolean(active)}
            onClick={onClick}
            className={cn(
                'flex-none cursor-pointer border-e border-border px-5 py-[7px] whitespace-nowrap',
                active
                    ? 'bg-card font-semibold shadow-[inset_0_2px_0_var(--primary)]'
                    : 'text-muted-foreground',
            )}
        >
            <bdi>{children}</bdi>
        </button>
    );
}

const previewVariants = cva('min-h-0 min-w-0 flex-col', {
    variants: {
        width: { desktop: 'w-1/2 flex-none', tablet: 'w-1/2 flex-none', phone: 'flex-1' },
        hidden: { true: 'hidden', false: 'flex' },
    },
    defaultVariants: { width: 'desktop', hidden: false },
});

function LivePreview({
    width,
    hidden,
    narrow,
    toolbar,
    children,
}: { toolbar: ReactNode; narrow?: boolean } & VariantProps<typeof previewVariants> & Children) {
    return (
        <section aria-label={t('Preview')} className={previewVariants({ width, hidden })}>
            <div className="flex min-h-[34px] flex-none items-center gap-2 border-b border-border bg-secondary px-5 py-0.5 text-xs text-muted-foreground phone:min-h-11">
                {toolbar}
            </div>
            <div
                className={cn(
                    'relative flex min-h-0 flex-1 justify-center overflow-auto',
                    narrow ? 'bg-canvas' : 'bg-white',
                )}
            >
                {children}
            </div>
        </section>
    );
}

const sandboxVariants = cva('border-0 bg-white', {
    variants: {
        fit: {
            full: 'size-full',
            narrow: 'h-full w-[375px] max-w-full border-x border-border',
            unseen: 'pointer-events-none absolute size-px opacity-0',
        },
    },
    defaultVariants: { fit: 'full' },
});

function SandboxFrame({
    ref,
    page,
    fit,
    forms = false,
}: { ref?: Ref<HTMLIFrameElement>; page: string; forms?: boolean } & VariantProps<
    typeof sandboxVariants
>) {
    const unseen = fit === 'unseen';
    return (
        <iframe
            ref={ref}
            title={unseen ? t('Script sandbox') : t('Page preview')}
            sandbox={forms ? 'allow-scripts allow-forms' : 'allow-scripts'}
            referrerPolicy="no-referrer"
            srcDoc={page}
            tabIndex={unseen ? -1 : undefined}
            aria-hidden={unseen || undefined}
            className={sandboxVariants({ fit })}
        />
    );
}

const outputVariants = cva('flex-col border-t border-border bg-card', {
    variants: {
        fill: { true: 'min-h-0 flex-1', false: 'h-[200px] flex-none' },
        hidden: { true: 'hidden', false: 'flex' },
    },
    defaultVariants: { fill: false, hidden: false },
});

function OutputPanel({
    tabs,
    actions,
    fill,
    hidden,
    children,
}: { tabs: ReactNode; actions?: ReactNode } & VariantProps<typeof outputVariants> & Children) {
    return (
        <section aria-label={t('Output')} className={outputVariants({ fill, hidden })}>
            <div className="flex min-h-9 flex-none items-center gap-[18px] border-b border-border px-5 text-xs font-semibold text-muted-foreground">
                {tabs}
                <span className="flex-1" />
                {actions}
            </div>
            <div
                role="log"
                aria-label={t('Console output')}
                className="relative flex min-h-0 flex-1 flex-col overflow-auto px-5 py-1.5"
            >
                {t(children)}
            </div>
        </section>
    );
}

function OutputTab({
    active,
    onClick,
    children,
}: { active?: boolean; onClick?: () => void } & Children) {
    return (
        <button
            type="button"
            aria-pressed={Boolean(active)}
            onClick={onClick}
            className={cn(
                'cursor-pointer py-2',
                active && 'text-foreground shadow-[inset_0_-2px_0_var(--primary)]',
            )}
        >
            {t(children)}
        </button>
    );
}

const consoleLineVariants = cva('code-text flex gap-3 border-b border-border', {
    variants: {
        level: {
            log: 'text-foreground',
            info: 'text-foreground',
            warn: 'text-warning',
            error: 'text-destructive',
        },
    },
    defaultVariants: { level: 'log' },
});

function ConsoleLine({
    level,
    source,
    onSource,
    children,
}: { source?: string; onSource?: () => void } & VariantProps<typeof consoleLineVariants> &
    Children) {
    return (
        <div data-slot="console-line" className={consoleLineVariants({ level })}>
            <span className="min-w-0 flex-1 overflow-x-auto whitespace-pre">{t(children)}</span>
            {source ? (
                <button
                    type="button"
                    onClick={onSource}
                    className="flex-none cursor-pointer self-start text-muted-foreground hover:underline"
                >
                    {source}
                </button>
            ) : null}
        </div>
    );
}

export {
    ConsoleLine,
    EditorColumn,
    EditorTab,
    EditorTabs,
    ExplorerFile,
    ExplorerItem,
    LivePreview,
    OutputPanel,
    OutputTab,
    SandboxFrame,
};
