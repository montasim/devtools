import { ArrowRight01Icon, Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';

import { cn } from '@/lib/utils';

type Children = { children: ReactNode };

type LineTone = 'added' | 'removed' | undefined;

const lineVariants = cva('', {
    variants: {
        tone: {
            added: 'bg-primary-soft text-primary-text',
            removed: 'bg-destructive-soft text-destructive',
        },
    },
});

function CodeBlock({
    lines,
    wrap,
    numbered = true,
    tones,
    boxed,
}: {
    lines: ReactNode[];
    wrap?: boolean;
    boxed?: boolean;
    numbered?: boolean;
    tones?: LineTone[];
}) {
    return (
        <div
            data-copy-source
            className={cn(
                'm-0 font-mono text-xs leading-[1.75] text-foreground',
                wrap ? 'whitespace-pre-wrap' : 'overflow-auto whitespace-pre',
                boxed && 'rounded-lg border border-border bg-muted px-2.5 py-2',
            )}
        >
            {lines.map((line, index) => (
                <div
                    key={index}
                    data-line={index + 1}
                    className={lineVariants({ tone: tones?.[index] })}
                >
                    {numbered ? (
                        <span
                            data-copy="skip"
                            className="inline-block w-[2.2em] text-muted-foreground opacity-60 select-none"
                        >
                            {index + 1}
                        </span>
                    ) : null}
                    {line}
                </div>
            ))}
        </div>
    );
}

const tokenVariants = cva('', {
    variants: {
        kind: {
            string: 'text-syntax-1',
            keyword: 'text-syntax-2',
            name: 'text-syntax-3',
            number: 'text-syntax-4',
            muted: 'text-muted-foreground',
        },
    },
});

function Token({ kind, children }: VariantProps<typeof tokenVariants> & Children) {
    return <span className={tokenVariants({ kind })}>{children}</span>;
}

function Match({ selection, children }: { selection?: 'padded' | 'flat' } & Children) {
    return (
        <mark
            className={cn(
                'bg-primary-soft',
                selection === 'padded' && 'rounded-[3px] px-[3px] text-foreground',
                selection === 'flat' && 'text-foreground',
                !selection && 'rounded-[3px] text-primary-text',
            )}
        >
            {children}
        </mark>
    );
}

const codeTextVariants = cva('font-mono leading-[1.75] whitespace-pre text-foreground', {
    variants: { size: { sm: 'text-xs', lg: 'text-[22px]' } },
    defaultVariants: { size: 'sm' },
});

function CodeText({ size, children }: VariantProps<typeof codeTextVariants> & Children) {
    return <span className={codeTextVariants({ size })}>{children}</span>;
}

function PaneToolbar({ size = 'default', children }: { size?: 'default' | 'compact' } & Children) {
    return (
        <div
            className={cn(
                'flex flex-none flex-wrap items-center border-b border-border',
                size === 'default' ? 'gap-2.5 px-3 py-2' : 'gap-1.5 px-2.5 py-1.5',
            )}
        >
            {children}
        </div>
    );
}

const codeSurfaceVariants = cva('min-h-0 flex-1', {
    variants: {
        pad: { sm: 'bg-card p-3', md: 'bg-card p-3.5' },
        overflow: { scroll: 'overflow-auto', clip: 'overflow-hidden' },
    },
    defaultVariants: { pad: 'sm', overflow: 'scroll' },
});

function CodeSurface({
    pad,
    overflow,
    children,
}: VariantProps<typeof codeSurfaceVariants> & Children) {
    return <div className={codeSurfaceVariants({ pad, overflow })}>{children}</div>;
}

const smooth = (): ScrollBehavior =>
    window.matchMedia('(prefers-reduced-motion: no-preference)').matches ? 'smooth' : 'auto';

function scrollerOf(node: HTMLElement) {
    for (let parent: HTMLElement | null = node; parent; parent = parent.parentElement)
        if (parent.scrollHeight > parent.clientHeight + 1) {
            const overflow = getComputedStyle(parent).overflowY;
            if (parent === node || overflow === 'auto' || overflow === 'scroll') return parent;
        }
    return undefined;
}

function offsetTop(field: HTMLTextAreaElement, offset: number) {
    const style = getComputedStyle(field);
    const mirror = document.createElement('div');
    Object.assign(mirror.style, {
        position: 'fixed',
        left: '-100000px',
        top: '0',
        width: `${field.clientWidth}px`,
        font: style.font,
        lineHeight: style.lineHeight,
        letterSpacing: style.letterSpacing,
        tabSize: style.tabSize,
        padding: style.padding,
        whiteSpace: 'pre-wrap',
        overflowWrap: 'break-word',
        boxSizing: 'border-box',
    });
    mirror.textContent = `${field.value.slice(0, offset)}.`;
    document.body.append(mirror);
    const top = mirror.scrollHeight - (parseFloat(style.lineHeight) || 21);
    mirror.remove();
    return top;
}

function CodeInput({
    label,
    value,
    placeholder,
    onChange,
    jumpTo,
}: {
    label: string;
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
    jumpTo?: { line: number; at: number };
}) {
    const ref = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        const field = ref.current;
        if (!field || !jumpTo) return;
        const lines = field.value.split('\n');
        const offset = lines.slice(0, jumpTo.line).reduce((sum, line) => sum + line.length + 1, 0);
        field.focus({ preventScroll: true });
        field.setSelectionRange(offset, offset + (lines[jumpTo.line]?.length ?? 0));
        const scroller = scrollerOf(field);
        if (!scroller) return;
        const top =
            field.getBoundingClientRect().top -
            scroller.getBoundingClientRect().top +
            (scroller === field ? 0 : scroller.scrollTop) +
            offsetTop(field, offset) -
            24;
        scroller.scrollTo({ top: Math.max(0, top), behavior: smooth() });
    }, [jumpTo]);
    return (
        <textarea
            ref={ref}
            aria-label={label}
            value={value}
            placeholder={placeholder}
            spellCheck={false}
            onChange={(event) => onChange(event.target.value)}
            className="block h-full min-h-40 w-full resize-none bg-transparent font-mono text-xs leading-[1.75] text-foreground outline-none placeholder:text-muted-foreground"
        />
    );
}

function forwardContextMenu(frame: HTMLIFrameElement) {
    frame.contentDocument?.addEventListener('contextmenu', (event) => {
        if (event.shiftKey) return;
        event.preventDefault();
        const box = frame.getBoundingClientRect();
        frame.dispatchEvent(
            new MouseEvent('contextmenu', {
                bubbles: true,
                cancelable: true,
                button: 2,
                clientX: box.left + event.clientX,
                clientY: box.top + event.clientY,
            }),
        );
    });
}

function DocumentFrame({
    title,
    html,
    jumpTo,
}: {
    title: string;
    html: string;
    jumpTo?: { title: string; occurrence: number; at: number };
}) {
    const ref = useRef<HTMLIFrameElement>(null);
    useEffect(() => {
        const page = ref.current?.contentDocument;
        if (!page || !jumpTo) return;
        const found = [...page.querySelectorAll('h1,h2,h3,h4,h5,h6')].filter(
            (heading) => heading.textContent?.trim() === jumpTo.title,
        )[jumpTo.occurrence];
        found?.scrollIntoView({ block: 'start', behavior: smooth() });
    }, [jumpTo]);
    return (
        <iframe
            ref={ref}
            title={title}
            srcDoc={html}
            sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox"
            referrerPolicy="no-referrer"
            onLoad={(event) => forwardContextMenu(event.currentTarget)}
            className="block size-full min-h-40 flex-1 border-0 bg-card"
        />
    );
}

function PdfFrame({ title, pdf }: { title: string; pdf: Blob }) {
    const attach = useCallback(
        (node: HTMLIFrameElement | null) => {
            if (!node) return;
            const url = URL.createObjectURL(pdf);
            node.src = url;
            return () => URL.revokeObjectURL(url);
        },
        [pdf],
    );
    return (
        <iframe
            ref={attach}
            title={title}
            className="block size-full min-h-40 flex-1 border-0 bg-card"
        />
    );
}

function PaneStack({ children }: Children) {
    return (
        <div className="flex min-h-0 flex-1 flex-col [&>*]:min-h-0 [&>*]:flex-1 [&>*+*]:border-t [&>*+*]:border-border">
            {children}
        </div>
    );
}

function PaneRow({ children }: Children) {
    return (
        <div className="flex min-h-0 flex-1 [&>*+*]:border-l [&>*+*]:border-border">{children}</div>
    );
}

function Dock({ header, children }: { header: ReactNode } & Children) {
    return (
        <section className="flex-none border-t border-border bg-card">
            <header className="flex items-center gap-1 border-b border-border px-2.5 py-1.5">
                {header}
            </header>
            <div className="px-3 py-2.5">{children}</div>
        </section>
    );
}

const paneVariants = cva('flex min-h-0 min-w-0 flex-col bg-card', {
    variants: {
        width: {
            fill: 'flex-1',
            source: 'w-[380px] flex-none',
            form: 'w-[320px] flex-none',
            'form-lg': 'w-[340px] flex-none',
            narrow: 'w-[300px] flex-none',
            tree: 'w-[190px] flex-none',
            'tree-sm': 'w-[150px] flex-none',
        },
    },
    defaultVariants: { width: 'fill' },
});

function Pane({
    title,
    titleSize = 'base',
    actions,
    width,
    children,
}: {
    title?: ReactNode;
    titleSize?: 'base' | 'xs';
    actions?: ReactNode;
} & VariantProps<typeof paneVariants> &
    Children) {
    return (
        <section className={paneVariants({ width })}>
            {title ? (
                <header className="flex h-[34px] flex-none items-center gap-2 border-b border-border px-3 text-xs text-muted-foreground">
                    <b
                        className={cn(
                            'font-semibold text-foreground',
                            titleSize === 'base' && 'text-base',
                        )}
                    >
                        {title}
                    </b>
                    <span className="flex-1" />
                    {actions}
                </header>
            ) : null}
            {children}
        </section>
    );
}

const placeholderVariants = cva('flex min-h-0 flex-1 text-muted-foreground', {
    variants: {
        tone: {
            card: 'items-start bg-card p-4',
            muted: 'items-center justify-center bg-secondary p-5 text-center',
            centered: 'items-center justify-center bg-card p-5 text-center',
            canvas: 'min-w-0 items-center justify-center overflow-hidden bg-canvas',
        },
    },
    defaultVariants: { tone: 'card' },
});

function Placeholder({ tone, children }: VariantProps<typeof placeholderVariants> & Children) {
    return <div className={placeholderVariants({ tone })}>{children}</div>;
}

function TextSurface({ children }: Children) {
    return (
        <div className="min-h-0 flex-1 overflow-auto bg-card p-3.5 text-[13px] leading-[1.6] text-foreground">
            {children}
        </div>
    );
}

function PhoneTabs({ children }: Children) {
    return (
        <div className="flex flex-none gap-1.5 border-b border-border bg-canvas px-3 py-2">
            {children}
        </div>
    );
}

function PatternField({ label, children }: { label: string } & Children) {
    return (
        <span
            role="textbox"
            aria-label={label}
            className="inline-flex h-8 min-w-[200px] flex-1 items-center gap-1.5 rounded-lg border border-border-strong bg-card px-[9px] font-mono text-sm whitespace-nowrap text-foreground"
        >
            {children}
        </span>
    );
}

function ReferenceList({ children }: Children) {
    return <div className="min-h-0 flex-1 overflow-auto bg-card">{children}</div>;
}

function ReferenceRow({
    code,
    title,
    detail,
    selected,
    onClick,
}: {
    code: string;
    title: string;
    detail: string;
    selected?: boolean;
    onClick?: () => void;
}) {
    return (
        <button
            type="button"
            aria-current={selected ? 'true' : undefined}
            onClick={onClick}
            className={cn(
                'flex w-full cursor-pointer items-center gap-3 border-b border-border px-3.5 py-2.5 text-left hover:bg-secondary',
                selected && 'bg-primary-soft hover:bg-primary-soft',
            )}
        >
            <b className="min-w-[34px] font-mono text-base font-semibold">{code}</b>
            <span className="grid flex-1">
                <b className="font-semibold">{title}</b>
                <span className="text-xs text-muted-foreground">{detail}</span>
            </span>
            <HugeiconsIcon icon={ArrowRight01Icon} className="size-[17px]" />
        </button>
    );
}

function MatchList({ children }: Children) {
    return <div className="grid gap-1.5">{children}</div>;
}

function MatchItem({ value, detail }: { value: string; detail: string }) {
    return (
        <div className="grid gap-0.5">
            <span className="font-mono text-xs leading-[1.75] text-foreground">{value}</span>
            <span>{detail}</span>
        </div>
    );
}

function LineList({ lines }: { lines: string[] }) {
    return (
        <div className="grid">
            {lines.map((line) => (
                <span key={line}>{line}</span>
            ))}
        </div>
    );
}

const statusNoteVariants = cva('inline-flex items-center gap-1 [&>svg]:size-[17px]', {
    variants: {
        tone: {
            success: 'text-primary',
            danger: 'text-destructive',
            warning: 'text-warning',
            muted: 'text-muted-foreground',
        },
    },
    defaultVariants: { tone: 'muted' },
});

function StatusNote({
    tone,
    icon,
    children,
}: VariantProps<typeof statusNoteVariants> & { icon?: IconSvgElement } & Children) {
    return (
        <span className={statusNoteVariants({ tone })}>
            {icon ? <HugeiconsIcon icon={icon} /> : null}
            {children}
        </span>
    );
}

function codeText(block: Element) {
    return Array.from(block.querySelectorAll('[data-line]'))
        .map((line) =>
            Array.from(line.childNodes)
                .filter((node) => !(node instanceof HTMLElement && node.dataset.copy === 'skip'))
                .map((node) => node.textContent)
                .join(''),
        )
        .join('\n');
}

function nearbyText(button: HTMLElement) {
    for (let at = button.parentElement; at; at = at.parentElement) {
        const code = at.querySelector('[data-copy-source]');
        if (code) return codeText(code);
        if (at.tagName === 'SECTION')
            return Array.from(at.children)
                .filter(
                    (part): part is HTMLElement =>
                        part instanceof HTMLElement && part.tagName !== 'HEADER',
                )
                .map((part) => part.innerText.trim())
                .filter(Boolean)
                .join('\n');
    }
    return '';
}

function CopyButton({ label = 'Copy', text }: { label?: string; text?: string }) {
    const [note, setNote] = useState('');
    useEffect(() => {
        if (!note) return;
        const timer = setTimeout(() => setNote(''), 1600);
        return () => clearTimeout(timer);
    }, [note]);
    return (
        <Button
            variant="ghost"
            size="sm"
            aria-live="polite"
            onClick={(event) => {
                const value = (text ?? nearbyText(event.currentTarget)).trim();
                if (!value) return setNote('Nothing to copy');
                navigator.clipboard.writeText(value).then(
                    () => setNote('Copied'),
                    () => setNote('Copy failed'),
                );
            }}
        >
            <HugeiconsIcon icon={note === 'Copied' ? Tick02Icon : Copy01Icon} />
            {note || label}
        </Button>
    );
}

export {
    CodeInput,
    DocumentFrame,
    PdfFrame,
    CopyButton,
    Dock,
    CodeBlock,
    CodeText,
    CodeSurface,
    LineList,
    Match,
    MatchItem,
    MatchList,
    Pane,
    PaneRow,
    PaneStack,
    PaneToolbar,
    PatternField,
    PhoneTabs,
    Placeholder,
    ReferenceList,
    ReferenceRow,
    StatusNote,
    TextSurface,
    Token,
};
