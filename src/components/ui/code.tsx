import { Copy01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import {
    memo,
    useCallback,
    useEffect,
    useRef,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from 'react';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { CodeEditor } from '@/components/ui/code-editor';
import { useTouchText } from '@/hooks/use-phone';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';

import { ArrowRight01Icon } from '@/lib/arrow-icons';
import type { TextMark } from '@/lib/text-marks';
import { cn } from '@/lib/utils';
import { motionAllowed, uiZoom } from '@/lib/appearance';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

type LineTone = 'added' | 'removed' | undefined;

const CURRENT_CHANGE =
    'outline-2 -outline-offset-2 outline-primary motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-500';

const lineVariants = cva('', {
    variants: {
        tone: {
            added: 'bg-primary-soft text-primary-text',
            removed: 'bg-destructive-soft text-destructive',
        },
    },
});

type LineLook = {
    wrap?: boolean;
    numbered: boolean;
    tones?: LineTone[];
    changeOf: Map<number, number>;
    current?: number;
};

const CHUNK = 200;

function CodeLine({ line, index, look }: { line: ReactNode; index: number; look: LineLook }) {
    return (
        <div
            data-line={index + 1}
            data-change={look.changeOf.get(index)}
            className={cn(
                lineVariants({ tone: look.tones?.[index] }),
                look.wrap && look.numbered && 'ps-(--code-gutter) -indent-(--code-gutter)',
                look.current !== undefined &&
                    look.changeOf.get(index) === look.current &&
                    CURRENT_CHANGE,
            )}
        >
            {look.numbered ? (
                <span
                    data-copy="skip"
                    data-line-number
                    className="inline-block w-(--code-gutter) indent-0 text-muted-foreground opacity-80 select-none"
                >
                    {index + 1}
                </span>
            ) : null}
            {line}
        </div>
    );
}

const sameChunk = (
    before: { lines: ReactNode[]; from: number; look: LineLook },
    after: { lines: ReactNode[]; from: number; look: LineLook },
) =>
    before.from === after.from &&
    before.look.wrap === after.look.wrap &&
    before.look.numbered === after.look.numbered &&
    before.look.current === after.look.current &&
    before.lines.length === after.lines.length &&
    before.lines.every(
        (line, at) =>
            line === after.lines[at] &&
            before.look.tones?.[after.from + at] === after.look.tones?.[after.from + at] &&
            before.look.changeOf.get(after.from + at) === after.look.changeOf.get(after.from + at),
    );

const CodeChunk = memo(function CodeChunk({
    lines,
    from,
    look,
}: {
    lines: ReactNode[];
    from: number;
    look: LineLook;
}) {
    return (
        <div
            className="[content-visibility:auto]"
            style={{ containIntrinsicBlockSize: `auto ${lines.length * 1.75}em` }}
        >
            {lines.map((line, at) => (
                <CodeLine key={from + at} line={line} index={from + at} look={look} />
            ))}
        </div>
    );
}, sameChunk);

function CodeBlock({
    lines,
    wrap,
    numbered = true,
    tones,
    boxed,
    starts,
    current,
    worded,
}: {
    lines: ReactNode[];
    worded?: boolean;
    wrap?: boolean;
    boxed?: boolean;
    numbered?: boolean;
    tones?: LineTone[];
    starts?: number[];
    current?: number;
}) {
    const look: LineLook = {
        wrap,
        numbered,
        tones,
        current,
        changeOf: new Map(starts?.map((line, change) => [line, change])),
    };
    const chunks = Array.from({ length: Math.ceil(lines.length / CHUNK) }, (_, at) => at * CHUNK);
    return (
        <div
            data-copy-source
            dir={worded ? undefined : 'ltr'}
            className={cn(
                'm-0 code-text text-foreground',
                wrap
                    ? '[overflow-wrap:anywhere] whitespace-pre-wrap'
                    : 'overflow-auto whitespace-pre',
                boxed && 'rounded-lg border border-border bg-muted px-2.5 py-2',
            )}
        >
            {lines.length <= CHUNK
                ? lines.map((line, index) => (
                      <CodeLine key={index} line={line} index={index} look={look} />
                  ))
                : chunks.map((from) => (
                      <CodeChunk
                          key={from}
                          lines={lines.slice(from, from + CHUNK)}
                          from={from}
                          look={look}
                      />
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

const codeTextVariants = cva('code-text whitespace-pre text-foreground', {
    variants: { size: { sm: '', lg: 'text-[22px]' } },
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
                size === 'default'
                    ? 'min-h-[34px] gap-2 px-5 py-0.5 phone:py-2'
                    : 'gap-2 px-5 py-1.5',
            )}
        >
            {children}
        </div>
    );
}

const codeSurfaceVariants = cva('min-h-0 flex-1', {
    variants: {
        pad: { none: 'bg-card', sm: 'bg-card p-5', md: 'bg-card p-5' },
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

const smooth = (): ScrollBehavior => (motionAllowed() ? 'smooth' : 'auto');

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
        fontFamily: style.fontFamily,
        fontSize: style.fontSize,
        fontWeight: style.fontWeight,
        fontVariantLigatures: style.fontVariantLigatures,
        fontFeatureSettings: style.fontFeatureSettings,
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
    short,
    marks,
    wrap,
    numbers,
}: {
    label: string;
    value: string;
    placeholder?: string;
    onChange: (value: string) => void;
    jumpTo?: { line: number; at: number };
    short?: boolean;
    marks?: TextMark[];
    wrap?: boolean;
    numbers?: boolean;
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
            (field.getBoundingClientRect().top - scroller.getBoundingClientRect().top) / uiZoom() +
            (scroller === field ? 0 : scroller.scrollTop) +
            offsetTop(field, offset) -
            24;
        scroller.scrollTo({ top: Math.max(0, top), behavior: smooth() });
    }, [jumpTo]);
    return (
        <CodeEditor
            ref={ref}
            label={label}
            value={value}
            placeholder={placeholder}
            onChange={onChange}
            short={short}
            marks={marks}
            wrap={wrap}
            numbers={numbers}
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
            title={t(title)}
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
            title={t(title)}
            className="block size-full min-h-40 flex-1 border-0 bg-card"
        />
    );
}

const paneStackVariants = cva(
    'flex min-h-0 flex-1 flex-col [&>*]:min-h-0 [&>*]:flex-1 [&>*+*]:border-t [&>*+*]:border-border',
    {
        variants: {
            split: {
                even: '',
                short: '[&>*:first-child]:h-[156px] [&>*:first-child]:flex-none',
                found: '[&>*:first-child]:flex-[2] [&>*:last-child]:flex-[3] [&>*:nth-child(2)]:flex-none',
            },
        },
        defaultVariants: { split: 'even' },
    },
);

function PaneStack({ split, children }: VariantProps<typeof paneStackVariants> & Children) {
    return <div className={paneStackVariants({ split })}>{children}</div>;
}

function PaneRow({ divider = 'default', children }: { divider?: 'default' | 'edge' } & Children) {
    return (
        <div
            className={cn(
                'flex min-h-0 flex-1 @max-[600px]/main:flex-col @max-[600px]/main:[&>*]:w-full @max-[600px]/main:[&>*]:flex-1',
                divider === 'edge'
                    ? '[&>*:first-child]:border-e [&>*:first-child]:border-border @max-[600px]/main:[&>*:first-child]:border-e-0 @max-[600px]/main:[&>*:first-child]:border-b'
                    : '[&>*+*]:border-s [&>*+*]:border-border @max-[600px]/main:[&>*+*]:border-s-0 @max-[600px]/main:[&>*+*]:border-t',
            )}
        >
            {children}
        </div>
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
    lead,
    actions,
    width,
    children,
}: {
    title?: ReactNode;
    titleSize?: 'base' | 'xs';
    lead?: ReactNode;
    actions?: ReactNode;
} & VariantProps<typeof paneVariants> &
    Children) {
    return (
        <section className={paneVariants({ width })}>
            {title || actions ? (
                <header
                    className={cn(
                        'flex h-[34px] flex-none items-center gap-2 border-b border-border px-5 text-xs text-muted-foreground max-sm:gap-1',
                        title
                            ? 'phone:h-11'
                            : 'phone:h-auto phone:min-h-11 phone:flex-wrap phone:py-1',
                    )}
                >
                    {lead}
                    <b
                        className={cn(
                            'min-w-0 truncate font-semibold text-foreground',
                            titleSize === 'base' && 'text-base',
                        )}
                    >
                        {t(title)}
                    </b>
                    <span className="flex-1" />
                    {actions}
                </header>
            ) : null}
            {children}
        </section>
    );
}

const placeholderVariants = cva('flex min-h-0 flex-1', {
    variants: {
        tone: {
            card: 'items-start bg-card p-5 text-placeholder',
            inline: 'items-start py-1.5 text-muted-foreground',
            muted: 'items-center justify-center bg-secondary p-5 text-center text-muted-foreground',
            centered: 'items-center justify-center bg-card p-5 text-center text-muted-foreground',
            canvas: 'min-w-0 items-center justify-center overflow-hidden bg-canvas text-muted-foreground',
        },
    },
    defaultVariants: { tone: 'card' },
});

function Placeholder({ tone, children }: VariantProps<typeof placeholderVariants> & Children) {
    const worded = useTouchText();
    return <div className={placeholderVariants({ tone })}>{worded(children)}</div>;
}

function TextSurface({ children }: Children) {
    return (
        <div className="min-h-0 flex-1 overflow-auto bg-card p-5 text-[13px] leading-[1.6] text-foreground">
            {children}
        </div>
    );
}

function PhoneTabs({ children }: Children) {
    return (
        <div className="flex flex-none gap-1.5 border-b border-border bg-canvas px-5 py-2">
            {children}
        </div>
    );
}

function PatternField({ label, children }: { label: string } & Children) {
    return (
        <span
            role="textbox"
            aria-label={t(label)}
            className="inline-flex h-8 min-w-[200px] flex-1 [scrollbar-width:none] items-center gap-1.5 overflow-x-auto rounded-lg border border-border-strong bg-card px-[9px] font-mono text-sm whitespace-nowrap text-foreground"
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
            data-copy="keep"
            aria-current={selected ? 'true' : undefined}
            onClick={onClick}
            className={cn(
                'flex w-full cursor-pointer items-center gap-3 border-b border-border px-5 py-2.5 text-start hover:bg-secondary',
                selected && 'bg-primary-soft hover:bg-primary-soft',
            )}
        >
            <b className="min-w-[34px] font-mono text-base font-semibold">{code}</b>
            <span className="grid flex-1">
                <b className="font-semibold">{t(title)}</b>
                <span className="text-xs text-muted-foreground">{t(detail)}</span>
            </span>
            <HugeiconsIcon icon={ArrowRight01Icon} className="size-[17px]" />
        </button>
    );
}

const TILE_STEPS: Record<string, (columns: number) => number> = {
    ArrowLeft: () => -1,
    ArrowRight: () => 1,
    ArrowUp: (columns) => -columns,
    ArrowDown: (columns) => columns,
};

function tileStep(key: string, at: number, columns: number, count: number) {
    const step = TILE_STEPS[key];
    return step ? Math.min(count - 1, Math.max(0, at + step(columns))) : undefined;
}

console.assert(tileStep('ArrowDown', 1, 3, 10) === 4, 'down moves one row');
console.assert(tileStep('ArrowUp', 1, 3, 10) === 0, 'up stops at the first tile');
console.assert(tileStep('ArrowRight', 9, 3, 10) === 9, 'right stops at the last tile');
console.assert(tileStep('Enter', 2, 3, 10) === undefined, 'other keys are left alone');

function moveAcrossTiles(event: KeyboardEvent<HTMLDivElement>) {
    const tiles = [...event.currentTarget.querySelectorAll<HTMLButtonElement>(':scope > button')];
    const at = tiles.findIndex((tile) => tile === document.activeElement);
    if (at < 0) return;
    const top = tiles[0]?.offsetTop;
    const columns = Math.max(1, tiles.filter((tile) => tile.offsetTop === top).length);
    const next = tileStep(event.key, at, columns, tiles.length);
    if (next === undefined) return;
    event.preventDefault();
    tiles[next]?.focus();
}

function ReferenceGrid({ children }: Children) {
    return (
        <div
            onKeyDown={moveAcrossTiles}
            className="grid min-h-0 flex-1 auto-rows-min grid-cols-[repeat(auto-fill,minmax(260px,1fr))] content-start gap-2 overflow-auto bg-card p-5"
        >
            {children}
        </div>
    );
}

const TILE_CASCADE = 24;

function ReferenceTile({
    code,
    title,
    detail,
    index,
    glyph,
    selected,
    onClick,
}: {
    code: string;
    title: string;
    detail: ReactNode;
    index: number;
    glyph?: boolean;
    selected?: boolean;
    onClick?: () => void;
}) {
    return (
        <button
            type="button"
            data-copy="keep"
            aria-current={selected ? 'true' : undefined}
            onClick={onClick}
            style={index < TILE_CASCADE ? { animationDelay: `${index * 15}ms` } : undefined}
            className={cn(
                'flex min-h-16 w-full min-w-0 cursor-pointer items-start gap-2.5 rounded-lg border border-border bg-card px-3 py-2.5 text-start hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                index < TILE_CASCADE &&
                    'motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:fill-mode-both motion-safe:slide-in-from-bottom-1',
                selected && 'border-primary bg-primary-soft hover:bg-primary-soft',
            )}
        >
            <b
                className={cn(
                    'min-w-[34px] font-mono font-semibold phone:max-w-[45%] phone:wrap-break-word',
                    glyph ? 'text-[24px] leading-8' : 'text-[15px] leading-6',
                )}
            >
                {code}
            </b>
            <span className="grid min-w-0 flex-1 gap-0.5">
                <b className="truncate font-semibold wrap-anywhere phone:whitespace-normal">
                    {t(title)}
                </b>
                <span className="line-clamp-2 text-xs text-muted-foreground">{t(detail)}</span>
            </span>
        </button>
    );
}

function StyleGrid({ art, children }: { art?: boolean } & Children) {
    return (
        <div
            onKeyDown={moveAcrossTiles}
            className={cn(
                'grid min-h-0 flex-1 auto-rows-min content-start gap-2 overflow-auto bg-card p-5',
                art
                    ? 'grid-cols-[repeat(auto-fill,minmax(420px,1fr))]'
                    : 'grid-cols-[repeat(auto-fill,minmax(260px,1fr))]',
            )}
        >
            {children}
        </div>
    );
}

function StyleTile({
    name,
    family,
    text,
    index,
    art,
    copy,
    rest,
}: {
    name: string;
    family: string;
    text: string;
    index: number;
    art?: boolean;
    copy?: () => string;
    rest?: string;
}) {
    const [copied, setCopied] = useState(false);
    useEffect(() => {
        if (!copied) return;
        const timer = setTimeout(() => setCopied(false), 1600);
        return () => clearTimeout(timer);
    }, [copied]);
    return (
        <button
            type="button"
            data-copy="keep"
            aria-label={t('Copy {{a}}', { a: t(name) })}
            onClick={() =>
                navigator.clipboard.writeText(copy ? copy() : text).then(
                    () => setCopied(true),
                    () => setCopied(false),
                )
            }
            style={{ animationDelay: `${Math.min(index, 30) * 15}ms` }}
            className={cn(
                'flex w-full min-w-0 cursor-pointer flex-col gap-2 rounded-lg border border-border bg-card px-3 py-2.5 text-start hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:fill-mode-both motion-safe:slide-in-from-bottom-1',
                copied && 'border-primary',
            )}
        >
            <span className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
                <b className="truncate font-semibold text-foreground">{t(name)}</b>
                <span className="truncate">{t(family)}</span>
                <span
                    aria-live="polite"
                    data-copy="skip"
                    className={cn(
                        'ms-auto flex flex-none items-center gap-1',
                        copied && 'text-primary-text',
                    )}
                >
                    <HugeiconsIcon
                        icon={copied ? Tick02Icon : Copy01Icon}
                        className="size-[15px]"
                    />
                    {copied ? t('Copied') : t('Copy')}
                </span>
            </span>
            <span
                className={cn(
                    'min-w-0 text-[15px] leading-relaxed break-words whitespace-pre-line',
                    art && 'overflow-x-auto font-mono text-xs leading-tight whitespace-pre',
                )}
            >
                {text}
            </span>
            {rest ? <span className="text-xs text-muted-foreground">{rest}</span> : null}
        </button>
    );
}

function FoundStyles({ found }: { found: { name: string; words: string[]; sure?: number }[] }) {
    return (
        <div
            aria-label={t('Styles found in the input')}
            role="group"
            className="flex flex-none flex-wrap items-center gap-1.5 bg-card px-5 py-2 text-xs text-muted-foreground"
        >
            <span>
                {found.length ? t('Found') : t('The styles found in the text will appear here')}
            </span>
            {found.map((item) => (
                <Tooltip key={item.name}>
                    <TooltipTrigger asChild>
                        <Badge
                            tabIndex={0}
                            tone={
                                item.name === 'Unrecognized'
                                    ? 'warning'
                                    : item.name === 'Plain'
                                      ? 'neutral'
                                      : 'success'
                            }
                        >
                            {item.name} · {item.words.length}{' '}
                            {item.words.length === 1 ? 'word' : 'words'}
                        </Badge>
                    </TooltipTrigger>
                    <TooltipContent>
                        {item.words.slice(0, 8).join(' ')}
                        {item.words.length > 8
                            ? t(' +{{a}} more', { a: item.words.length - 8 })
                            : ''}
                        {item.sure !== undefined
                            ? t(' · {{a}}% sure', { a: Math.round(item.sure * 100) })
                            : ''}
                    </TooltipContent>
                </Tooltip>
            ))}
        </div>
    );
}

function MatchList({ children }: Children) {
    return <div className="grid gap-1.5">{children}</div>;
}

function MatchItem({
    value,
    detail,
    onClick,
}: {
    value: string;
    detail: string;
    onClick?: () => void;
}) {
    const body = (
        <>
            <span className="code-text break-words whitespace-pre-wrap text-foreground">
                {value}
            </span>
            <span className="break-words">{t(detail)}</span>
        </>
    );
    return onClick ? (
        <button
            type="button"
            onClick={onClick}
            className="-mx-2 grid min-w-0 cursor-pointer gap-0.5 rounded-md px-2 py-1 text-start hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
        >
            {body}
        </button>
    ) : (
        <div className="grid min-w-0 gap-0.5">{body}</div>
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

const statusNoteVariants = cva(
    'inline-flex min-w-0 items-center gap-1 [&>svg]:size-[17px] [&>svg]:flex-none',
    {
        variants: {
            tone: {
                success: 'text-primary',
                danger: 'text-destructive',
                warning: 'text-warning',
                muted: 'text-muted-foreground',
            },
        },
        defaultVariants: { tone: 'muted' },
    },
);

function StatusNote({
    tone,
    icon,
    children,
}: VariantProps<typeof statusNoteVariants> & { icon?: IconSvgElement } & Children) {
    const worded = useTouchText();
    return (
        <span
            data-slot="status-note"
            title={typeof children === 'string' ? worded(children) : undefined}
            className={statusNoteVariants({ tone })}
        >
            {icon ? <HugeiconsIcon icon={icon} /> : null}
            <span className="truncate phone:whitespace-normal">{worded(children)}</span>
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

function CopyButton({
    label = 'Copy',
    text,
    html,
    get,
    iconOnly = false,
    disabled = text !== undefined && !text.trim(),
}: {
    label?: string;
    text?: string;
    html?: string;
    get?: () => string;
    iconOnly?: boolean;
    disabled?: boolean;
}) {
    const [note, setNote] = useState('');
    useEffect(() => {
        if (!note) return;
        const timer = setTimeout(() => setNote(''), 1600);
        return () => clearTimeout(timer);
    }, [note]);
    return (
        <Button
            variant="ghost"
            size={iconOnly ? 'icon' : 'sm'}
            disabled={disabled}
            aria-live="polite"
            aria-label={iconOnly ? t(note) || t(label) : undefined}
            onClick={(event) => {
                const value = (get?.() ?? text ?? nearbyText(event.currentTarget)).trim();
                if (!value) return setNote('Nothing to copy');
                const written = html
                    ? navigator.clipboard.write([
                          new ClipboardItem({
                              'text/html': new Blob([html], { type: 'text/html' }),
                              'text/plain': new Blob([value], { type: 'text/plain' }),
                          }),
                      ])
                    : navigator.clipboard.writeText(value);
                written.then(
                    () => setNote('Copied'),
                    () => setNote('Copy failed'),
                );
            }}
        >
            <HugeiconsIcon icon={note === 'Copied' ? Tick02Icon : Copy01Icon} />
            {iconOnly ? null : t(note) || t(label)}
        </Button>
    );
}

export {
    CodeInput,
    DocumentFrame,
    PdfFrame,
    CopyButton,
    Dock,
    FoundStyles,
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
    ReferenceGrid,
    ReferenceTile,
    StatusNote,
    StyleGrid,
    StyleTile,
    TextSurface,
    Token,
};
