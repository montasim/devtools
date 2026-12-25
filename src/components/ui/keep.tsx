import { Checkbox } from '@/components/ui/checkbox';
import { ArrowDown01Icon, ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { createLink } from '@tanstack/react-router';
import { cva, type VariantProps } from 'class-variance-authority';
import {
    Fragment,
    useState,
    type ComponentProps,
    type CSSProperties,
    type DragEvent,
    type ReactNode,
} from 'react';

import { CodeBlock } from '@/components/ui/code';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { VoiceSearch } from '@/components/ui/voice-search';
import { cn } from '@/lib/utils';
import { said, t } from '@/lib/language';

type Children = { children?: ReactNode };

const keepLayoutVariants = cva('', {
    variants: {
        kind: {
            row: 'flex min-h-0 flex-1 bg-card',
            column: 'flex min-h-0 min-w-0 flex-1 flex-col bg-card',
            clip: 'flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden bg-card',
            nav: 'flex w-[230px] flex-none flex-col gap-px overflow-hidden border-e border-border bg-background py-2.5',
            toolbar: 'flex flex-none items-center gap-2 border-b border-border px-5 py-2.5',
            'library-skeletons': 'grid max-w-[1080px] gap-3.5 p-5',
            'library-head': 'grid flex-none gap-3 border-b border-border p-5',
            'library-title': 'flex min-w-0 items-baseline gap-2.5',
            'library-tools': 'flex min-w-0 max-w-[1080px] flex-wrap items-center gap-2',
            'library-list': 'grid max-w-[1080px] content-start gap-px pt-1 pb-6',
            'library-preview': 'grid gap-3.5 p-5',
            'library-actions': 'grid gap-2',
            'library-group': 'grid gap-0.5',
            'library-nav':
                'flex w-[230px] flex-none flex-col gap-px overflow-hidden border-e border-border bg-background py-2.5 max-[1320px]:w-[216px]',
            'library-inspector':
                'flex w-[320px] flex-none flex-col overflow-y-auto border-s border-border bg-card max-[1320px]:w-[288px]',
            inspector:
                'flex w-[320px] flex-none flex-col overflow-hidden border-s border-border bg-card',
            'inspector-body': 'grid gap-2.5 p-5',
            'button-row': 'flex gap-2',
            'grow-button': 'flex flex-1 [&>*]:flex-1',
            'side-panel':
                'flex w-[340px] flex-none flex-col overflow-hidden border-s border-border bg-background',
            panel: 'flex flex-1 flex-col gap-3.5 overflow-hidden p-5',
            'field-group': 'grid gap-1.5',
            'option-row': 'flex items-center gap-2.5',
            'meta-row': 'flex items-center gap-2 text-xs text-muted-foreground',
            recent: 'mt-auto grid gap-1 border-t border-border pt-2.5',
            'recent-head': 'flex items-center',
            'editor-head': 'grid flex-none gap-2 px-5 pt-5 pb-2',
            'editor-head-phone': 'grid flex-none gap-2 px-5 pt-5 pb-1.5',
            'editor-tools': 'flex flex-wrap items-center gap-2',
            'editor-body': 'min-h-0 flex-1 overflow-hidden px-5 py-1.5',
            'editor-body-phone': 'min-h-0 flex-1 overflow-hidden px-5 py-1',
            'editor-hint': 'grid gap-2.5 pt-1.5 text-muted-foreground',
            'warning-slot': 'mx-3 mb-2',
            'phone-bar':
                'absolute end-0 bottom-0 start-0 z-41 flex flex-none flex-row items-center gap-2 rounded-t-[18px] border-t border-border bg-card px-5 py-2.5 shadow-[0_-10px_24px_-16px_rgb(0_0_0/0.3)]',
            'phone-sheet':
                'absolute end-0 bottom-0 start-0 z-41 flex flex-none flex-col gap-2 rounded-t-[18px] border-t border-border bg-card px-3 py-2.5 shadow-[0_-10px_24px_-16px_rgb(0_0_0/0.3)]',
            'center-stage': 'flex flex-1 flex-col items-center justify-center gap-3.5 bg-card p-5',
            'hero-stage':
                'flex flex-none flex-col items-center gap-3.5 border-b border-border bg-card px-5 pt-[clamp(28px,9vh,88px)] pb-8',
            'list-label': 'flex flex-none items-center gap-2 px-5 pt-5 pb-1',
            'short-column': 'grid w-full content-start gap-6 px-5 pt-[clamp(0px,4vh,40px)] pb-12',
            'links-center': 'mx-auto w-full max-w-[980px]',
            'links-card': 'grid overflow-hidden rounded-2xl border border-border bg-card',
            'links-head':
                'flex flex-wrap items-center gap-2.5 border-b border-border px-4 py-3 [&>b]:me-1',
            'links-head-phone':
                'flex flex-wrap items-center gap-2 border-b border-border px-3 py-2.5',
            'links-table': 'overflow-hidden px-2 pb-1',
            'links-tiles': 'grid gap-2 p-3',
            'links-wrap': 'flex-none px-5 py-4',
            'links-wrap-phone': 'flex-none px-5 py-3',
            'list-label-phone': 'flex flex-none items-center gap-2 px-5 pt-4 pb-1',
            scroll: 'flex min-h-0 flex-1 flex-col overflow-y-auto',
            promises: 'flex flex-wrap justify-center gap-[22px] text-sm text-muted-foreground',
            'promises-phone': 'flex flex-wrap justify-center gap-2.5 text-sm text-muted-foreground',
            promise: 'flex items-center gap-1.5',
            'short-head': 'grid flex-none gap-2.5 border-b border-border p-5',
            'short-head-phone': 'grid flex-none gap-2.5 border-b border-border p-5',
            'made-wrap': 'flex-none px-5 py-4',
            'made-wrap-phone': 'flex-none px-5 py-3',
            made: 'flex max-w-[860px] gap-4',
            'made-main': 'grid min-w-0 flex-1 gap-2.5',
            'made-side': 'grid w-[260px] flex-none content-start gap-2.5',
            'made-side-narrow': 'grid w-[220px] flex-none content-start gap-2.5',
            'spark-group': 'grid gap-1',
            'filter-row': 'flex flex-none items-center gap-2 px-5 py-1.5',
            'filter-row-phone': 'flex flex-none items-center gap-2 px-5 py-1.5',
            'table-wrap': 'overflow-hidden px-5',
            'cards-phone': 'grid gap-2 px-5',
            'top-bar':
                'flex h-12 flex-none items-center gap-2 border-b border-border bg-card px-3.5 phone:px-5',
            stage: 'relative flex-1 overflow-hidden bg-card',
            'stage-note':
                'absolute end-0 bottom-[18px] start-0 text-center text-xs text-muted-foreground',
            'overlay-center': 'absolute inset-0 flex items-center justify-center p-5',
            'overlay-bottom': 'absolute inset-0 flex items-end justify-center',
            'card-head': 'flex items-center gap-3',
            'card-title': 'grid gap-0.5',
            'badge-row': 'flex flex-wrap items-center gap-2',
            'note-row': 'flex items-start gap-2 text-xs text-muted-foreground',
            'ask-box': 'grid gap-1.5 rounded-[10px] bg-secondary p-3 [&>button]:justify-self-start',
            'wrap-row': 'flex flex-wrap items-center gap-2',
            'doc-scroll': 'flex flex-1 justify-center overflow-hidden bg-card',
            'doc-column': 'grid w-[min(760px,100%)] content-start gap-4 px-5 py-10',
            'doc-column-phone': 'grid w-full content-start gap-4 p-5',
            'result-column': 'grid w-[min(1040px,100%)] content-start gap-3.5 px-5 py-9',
            'result-column-phone': 'grid w-full content-start gap-3.5 p-5',
            meta: 'grid gap-2 border-b border-border pb-3.5',
            'tool-row': 'flex items-center gap-2',
            panes: 'flex gap-3',
            'panes-phone': 'flex flex-col gap-3',
            'page-foot':
                'flex flex-none items-center justify-center gap-2 border-t border-border p-2.5 text-xs text-muted-foreground',
        },
    },
});

function KeepLayout({ kind, children }: VariantProps<typeof keepLayoutVariants> & Children) {
    return <div className={keepLayoutVariants({ kind })}>{t(children)}</div>;
}

const keepTextVariants = cva('', {
    variants: {
        kind: {
            plain: '',
            muted: 'text-muted-foreground',
            'muted-xs': 'text-xs text-muted-foreground',
            'muted-sm': 'text-sm text-muted-foreground',
            'muted-center': 'text-center text-xs text-muted-foreground',
            'muted-pad': 'py-1.5 text-xs text-muted-foreground',
            count: 'ms-auto text-label font-normal text-muted-foreground',
            label: 'text-label font-semibold tracking-[.04em] text-muted-foreground uppercase',
            link: 'flex items-center text-xs text-primary-text [&_svg]:size-[17px]',
            spacer: 'flex-1',
            underline: 'underline',
            'underline-muted': 'text-muted-foreground underline',
            strong: 'font-semibold',
            'strong-ink': 'font-semibold text-foreground',
            sm: 'text-sm',
            medium: 'font-medium',
            'hint-lg': 'text-lg',
            grow: 'flex-1',
            home: 'flex items-center gap-2',
        },
    },
    defaultVariants: { kind: 'plain' },
});

function KeepText({ kind, children }: VariantProps<typeof keepTextVariants> & Children) {
    return <span className={keepTextVariants({ kind })}>{t(children)}</span>;
}

const keepActionClass =
    'cursor-pointer rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-primary-soft';

function KeepTextButton({
    kind,
    onClick,
    children,
}: VariantProps<typeof keepTextVariants> & { onClick: () => void } & Children) {
    return (
        <button
            type="button"
            onClick={onClick}
            className={cn(keepTextVariants({ kind }), keepActionClass)}
        >
            {t(children)}
        </button>
    );
}

function KeepAnchor({
    kind,
    ...props
}: ComponentProps<'a'> & VariantProps<typeof keepTextVariants>) {
    return <a {...said(props)} className={cn(keepTextVariants({ kind }), keepActionClass)} />;
}

const KeepRouteLink = createLink(KeepAnchor);

const keepHeadingVariants = cva('font-semibold', {
    variants: {
        size: {
            sm: 'text-md',
            md: 'text-lg',
            doc: 'text-[26px] tracking-[-.02em]',
            'doc-phone': 'text-[20px] tracking-[-.02em]',
            hero: 'text-center text-[28px] tracking-[-.02em]',
            'hero-phone': 'text-center text-[22px] tracking-[-.02em]',
            card: 'text-[17px]',
            notice: 'text-[19px] tracking-[-.01em]',
            title: 'truncate text-[22px] leading-[1.2] tracking-[-.02em] max-sm:text-[19px]',
            preview: 'text-[17px] leading-[1.3] tracking-[-.01em] break-words',
            page: 'text-[30px] tracking-[-.02em]',
            'page-phone': 'text-[22px] tracking-[-.02em]',
        },
        tone: { default: 'text-foreground', muted: 'text-muted-foreground' },
    },
    defaultVariants: { size: 'sm', tone: 'default' },
});

function KeepHeading({
    size,
    tone,
    children,
}: VariantProps<typeof keepHeadingVariants> & Children) {
    return <b className={keepHeadingVariants({ size, tone })}>{t(children)}</b>;
}

function KeepLineBreak() {
    return <br />;
}

function KeepNavItem({
    icon,
    label,
    count,
    current,
    onSelect,
}: {
    icon?: IconSvgElement;
    label: string;
    count?: ReactNode;
    current?: boolean;
    onSelect?: () => void;
}) {
    const Tag = onSelect ? 'button' : 'div';
    return (
        <Tag
            type={onSelect ? 'button' : undefined}
            onClick={onSelect}
            aria-current={current ? 'page' : undefined}
            className={cn(
                'mx-3 flex min-h-8 flex-none items-center gap-2 overflow-hidden rounded-lg px-2.5 text-start text-ellipsis whitespace-nowrap phone:min-h-10',
                onSelect &&
                    'cursor-pointer outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-primary-soft',
                current && 'bg-primary-soft font-semibold text-primary-text',
            )}
        >
            {icon ? (
                <HugeiconsIcon
                    icon={icon}
                    size={17}
                    className={cn(
                        'flex-none',
                        current ? 'text-primary-text' : 'text-muted-foreground',
                    )}
                />
            ) : null}
            <span className="min-w-0 truncate">{t(label)}</span>
            <span className="ms-auto text-label font-normal text-muted-foreground">{count}</span>
        </Tag>
    );
}

const keepSectionLabelVariants = cva(
    'flex-none text-2xs font-semibold tracking-[.05em] text-muted-foreground uppercase',
    {
        variants: {
            inset: {
                nav: 'px-3 pt-3.5 pb-1',
                list: 'px-4 pt-3 pb-1',
                rows: 'px-5 pt-4 pb-1.5',
                group: 'pb-0.5',
            },
        },
    },
);

function KeepSectionLabel({
    inset,
    children,
}: VariantProps<typeof keepSectionLabelVariants> & Children) {
    return <div className={keepSectionLabelVariants({ inset })}>{t(children)}</div>;
}

const keepFieldVariants = cva(
    'inline-flex h-7 phone:h-9 items-center gap-1.5 rounded-lg border border-border-strong bg-card px-2 text-sm whitespace-nowrap text-foreground [&_svg]:size-[17px] [&_svg]:flex-none',
    {
        variants: {
            width: {
                fit: '',
                search: 'max-w-[360px] flex-1',
                library: 'max-w-[360px] min-w-[200px] flex-1',
                links: 'w-[220px]',
                full: 'h-10 w-full justify-between',
                start: 'justify-self-start',
                stretch: 'w-full justify-between',
            },
            tone: {
                default: '',
                invalid: 'border-[#e5a29a] shadow-[0_0_0_3px_#fdecea]',
            },
        },
        defaultVariants: { width: 'fit', tone: 'default' },
    },
);

function KeepField({
    icon,
    trailing,
    menu,
    width,
    tone,
    value,
    onValueChange,
    onClick,
    onEnter,
    label,
    secret,
    children,
}: VariantProps<typeof keepFieldVariants> & {
    icon?: IconSvgElement;
    trailing?: IconSvgElement;
    menu?: boolean;
    value?: string;
    onValueChange?: (value: string) => void;
    onClick?: () => void;
    onEnter?: () => void;
    label?: string;
    secret?: boolean;
} & Children) {
    const [shown, setShown] = useState(false);
    const parts = (
        <>
            {icon ? <HugeiconsIcon icon={icon} /> : null}
            {onValueChange ? (
                <input
                    type={secret ? (shown ? 'text' : 'password') : 'search'}
                    aria-label={t(label)}
                    value={value}
                    placeholder={typeof children === 'string' ? children : undefined}
                    onChange={(event) => onValueChange(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter' && onEnter) onEnter();
                    }}
                    className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
                />
            ) : (
                children
            )}
            {menu ? <HugeiconsIcon icon={ArrowDown01Icon} /> : null}
            {secret ? (
                <button
                    type="button"
                    aria-label={shown ? t('Hide the password') : t('Show the password')}
                    aria-pressed={shown}
                    onClick={() => setShown(!shown)}
                    className="tap-area flex cursor-pointer items-center text-muted-foreground hover:text-foreground"
                >
                    <HugeiconsIcon icon={shown ? ViewOffIcon : ViewIcon} />
                </button>
            ) : trailing ? (
                <HugeiconsIcon icon={trailing} />
            ) : null}
            {onValueChange && !secret ? (
                <VoiceSearch
                    value={value ?? ''}
                    onValueChange={onValueChange}
                    label={label ?? 'Search'}
                />
            ) : null}
        </>
    );
    if (onClick) {
        return (
            <button
                type="button"
                aria-label={t(label)}
                onClick={onClick}
                className={cn(
                    keepFieldVariants({ width, tone }),
                    keepActionClass,
                    'rounded-lg hover:bg-secondary',
                )}
            >
                {parts}
            </button>
        );
    }
    return (
        <span
            className={cn(
                keepFieldVariants({ width, tone }),
                onValueChange &&
                    'focus-within:border-primary focus-within:ring-3 focus-within:ring-primary-soft',
            )}
        >
            {parts}
        </span>
    );
}

function KeepMenuField({
    icon,
    width,
    label,
    value,
    options,
    onValueChange,
    children,
}: VariantProps<typeof keepFieldVariants> & {
    icon?: IconSvgElement;
    label: string;
    value: string;
    options: string[];
    onValueChange: (value: string) => void;
} & Children) {
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                aria-label={t(label)}
                className={cn(
                    keepFieldVariants({ width }),
                    keepActionClass,
                    'rounded-lg hover:bg-secondary',
                )}
            >
                {icon ? <HugeiconsIcon icon={icon} /> : null}
                {children ?? t(value)}
                <HugeiconsIcon icon={ArrowDown01Icon} />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-auto">
                <DropdownMenuRadioGroup value={value} onValueChange={onValueChange}>
                    {options.map((option) => (
                        <DropdownMenuRadioItem key={option} value={option}>
                            {t(option)}
                        </DropdownMenuRadioItem>
                    ))}
                </DropdownMenuRadioGroup>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

function KeepCodeEditor({
    value,
    onValueChange,
    lines,
    label,
    hint,
}: {
    value: string;
    onValueChange: (value: string) => void;
    lines: ReactNode[];
    label: string;
    hint: ReactNode;
}) {
    const drop = (event: DragEvent<HTMLTextAreaElement>) => {
        const file = event.dataTransfer.files[0];
        if (!file) return;
        event.preventDefault();
        void file.text().then(onValueChange);
    };
    return (
        <div className="grid h-full min-h-0 overflow-auto phone:[&_*]:text-[16px]! [&>*]:[grid-area:1/1]">
            <div aria-hidden="true" className="pointer-events-none">
                {value ? <CodeBlock lines={lines} /> : t(hint)}
            </div>
            <textarea
                aria-label={t(label)}
                value={value}
                spellCheck={false}
                wrap="off"
                onChange={(event) => onValueChange(event.target.value)}
                onDrop={drop}
                className="field-sizing-content min-h-full w-full resize-none overflow-hidden bg-transparent ps-(--code-gutter) code-text whitespace-pre text-transparent caret-foreground outline-none selection:bg-primary-soft"
            />
        </div>
    );
}

function KeepEmpty({
    icon,
    title,
    action,
    children,
}: { icon: IconSvgElement; title: string; action?: ReactNode } & Children) {
    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 p-6 text-center text-muted-foreground">
            <span className="text-[28px] leading-[1.4] text-primary">
                <HugeiconsIcon icon={icon} size={17} className="inline-block align-[-.15em]" />
            </span>
            <b className="text-lg text-foreground">{t(title)}</b>
            <span className="max-w-[360px]">{t(children)}</span>
            {t(action)}
        </div>
    );
}

function KeepSkeleton({ width, height = 12 }: { width: string; height?: number }) {
    return (
        <span
            className="block flex-none rounded-md bg-[linear-gradient(90deg,var(--border),color-mix(in_srgb,var(--border-strong)_70%,var(--border))_50%,var(--border))]"
            style={{ width, height }}
        />
    );
}

function KeepSelectionBar({
    onClear,
    label,
    children,
}: { onClear: () => void; label: string } & Children) {
    return (
        <div className="flex flex-none items-center gap-2 bg-primary-soft px-4 py-1.5 text-primary-text">
            <Checkbox checked aria-label={t('Clear selection')} onCheckedChange={onClear} />
            <b>{t(label)}</b>
            <span className="flex-1" />
            {t(children)}
        </div>
    );
}

const keepTileIconVariants = cva(
    'inline-flex flex-none items-center justify-center rounded-lg [&_svg]:motion-safe:transition-transform [&_svg]:motion-safe:duration-200 group-hover:[&_svg]:motion-safe:scale-110',
    {
        variants: {
            size: { md: 'size-[30px]', lg: 'size-[42px] rounded-xl' },
            tone: {
                brand: 'bg-primary-soft text-primary-text',
                quiet: 'bg-primary-soft text-muted-foreground',
                grey: 'bg-secondary text-muted-foreground',
                hue: 'bg-[linear-gradient(160deg,color-mix(in_oklab,var(--h)_20%,var(--card)),color-mix(in_oklab,var(--h)_8%,var(--card)))] text-[color-mix(in_oklab,var(--h)_78%,var(--foreground))] shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--h)_24%,transparent)]',
            },
        },
        defaultVariants: { size: 'md', tone: 'brand' },
    },
);

function KeepTileIcon({
    icon,
    size,
    tone,
    hue,
}: VariantProps<typeof keepTileIconVariants> & { icon: IconSvgElement; hue?: string }) {
    return (
        <span
            className={keepTileIconVariants({ size, tone: hue ? 'hue' : tone })}
            style={hue ? ({ '--h': hue } as CSSProperties) : undefined}
        >
            <HugeiconsIcon icon={icon} size={size === 'lg' ? 20 : 17} />
        </span>
    );
}

function KeepListRow({
    check,
    leading,
    title,
    badge,
    detail,
    trailing,
    note,
    actions,
    selected,
    faded,
    onSelect,
    onOpen,
}: {
    check?: ReactNode;
    leading?: ReactNode;
    title: ReactNode;
    badge?: ReactNode;
    detail: ReactNode;
    trailing?: ReactNode;
    note?: ReactNode;
    actions?: ReactNode;
    selected?: boolean;
    faded?: boolean;
    onSelect?: () => void;
    onOpen?: () => void;
}) {
    return (
        <div
            aria-selected={selected}
            className={cn(
                'group relative mx-2 flex min-h-[60px] items-center gap-3 rounded-xl px-3 py-2 motion-safe:transition-[background-color,box-shadow] motion-safe:duration-150',
                selected
                    ? 'bg-primary-soft shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_28%,transparent)]'
                    : 'hover:bg-secondary',
            )}
        >
            <span className="relative flex flex-none">
                <span
                    className={cn(
                        'flex motion-safe:transition-opacity',
                        faded && 'opacity-55 grayscale',
                        check &&
                            (selected
                                ? 'opacity-0'
                                : 'group-focus-within:opacity-0 group-hover:opacity-0 group-has-[[data-state=checked]]:opacity-0'),
                    )}
                >
                    {leading}
                </span>
                {check ? (
                    <span
                        className={cn(
                            'absolute inset-0 z-1 flex items-center justify-center motion-safe:transition-opacity',
                            selected
                                ? 'opacity-100'
                                : 'opacity-0 group-hover:opacity-100 focus-within:opacity-100 has-[[data-state=checked]]:opacity-100',
                        )}
                    >
                        {check}
                    </span>
                ) : null}
            </span>
            <button
                type="button"
                onClick={onSelect ?? onOpen}
                onDoubleClick={onSelect ? onOpen : undefined}
                className={cn(
                    'min-w-0 flex-1 text-start outline-none before:absolute before:inset-0 before:rounded-xl focus-visible:before:ring-3 focus-visible:before:ring-primary-soft',
                    'cursor-pointer',
                )}
            >
                <span className="flex min-w-0 items-center gap-2">
                    <b
                        className={cn(
                            'truncate font-medium tracking-[-.005em]',
                            faded && 'text-muted-foreground',
                        )}
                    >
                        {t(title)}
                    </b>
                    {t(badge)}
                </span>
                <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                    {t(detail)}
                </span>
            </button>
            {trailing !== undefined ? (
                <span
                    className={cn(
                        'grid flex-none justify-items-end text-end text-xs text-muted-foreground tabular-nums',
                        actions && 'lg:group-focus-within:invisible lg:group-hover:invisible',
                    )}
                >
                    <span className="font-medium text-foreground">{trailing}</span>
                    {t(note)}
                </span>
            ) : null}
            {actions ? (
                <span className="invisible absolute end-3 top-1/2 z-1 flex -translate-y-1/2 items-center gap-1 rounded-lg bg-secondary ps-2 group-aria-selected:bg-primary-soft max-lg:hidden lg:group-focus-within:visible lg:group-hover:visible">
                    {actions}
                </span>
            ) : null}
        </div>
    );
}

function KeepCode({ lines }: { lines: string[] }) {
    return (
        <div className="font-mono text-[11.5px] leading-[1.75] whitespace-pre text-foreground">
            {lines.join('\n')}
        </div>
    );
}

function KeepSecretMark({ children }: Children) {
    return <span className="rounded-[3px] bg-[#fde68a] px-0.5 text-[#7a2e0e]">{children}</span>;
}

const keepCalloutVariants = cva(
    'flex items-start gap-2.5 rounded-[10px] border px-3 py-2.5 [&>svg]:size-[17px] [&>svg]:flex-none',
    {
        variants: {
            tone: {
                info: 'border-border bg-secondary text-xs',
                warning: 'border-[#f5c26b] bg-warning-soft text-sm text-warning',
            },
        },
        defaultVariants: { tone: 'info' },
    },
);

function KeepCallout({
    icon,
    tone,
    children,
}: VariantProps<typeof keepCalloutVariants> & { icon: IconSvgElement } & Children) {
    return (
        <div className={keepCalloutVariants({ tone })}>
            <HugeiconsIcon icon={icon} />
            <span>{t(children)}</span>
        </div>
    );
}

function KeepStats({
    items,
    columns = 3,
    value = 'lg',
}: {
    items: { label: string; value: string }[];
    columns?: 2 | 3;
    value?: 'lg' | 'base';
}) {
    return (
        <div className={cn('grid gap-2', columns === 3 ? 'grid-cols-3' : 'grid-cols-2')}>
            {items.map((item) => (
                <div key={item.label} className="grid gap-0.5 rounded-lg bg-secondary px-2.5 py-2">
                    <span className="text-label text-muted-foreground">{t(item.label)}</span>
                    <b className={value === 'lg' ? 'text-lg' : 'text-base'}>{item.value}</b>
                </div>
            ))}
        </div>
    );
}

function KeepLinkCard({
    url,
    detail,
    phone,
    children,
}: { url: string; detail: string; phone?: boolean } & Children) {
    return (
        <div className="grid gap-3 rounded-xl border border-primary bg-card p-3.5 shadow-[0_0_0_3px_var(--primary-soft)]">
            <div className="flex items-center gap-3">
                <span
                    role="img"
                    aria-label={t('QR code')}
                    className={cn(
                        'flex-none rounded-lg border-4 border-white bg-[repeating-conic-gradient(#0f172a_0_25%,#fff_0_50%)] bg-size-[16px_16px] outline-1 outline-border',
                        phone ? 'size-16' : 'size-[76px]',
                    )}
                />
                <div className="grid min-w-0 flex-1 gap-1">
                    <span className="flex items-center gap-1.5 text-xs font-semibold text-primary-text">
                        <span className="size-2 rounded-sm bg-primary shadow-[0_0_0_3px_var(--primary-soft)]" />
                        {t('Live · copied')}
                    </span>
                    <b
                        className={cn(
                            'truncate tracking-[-.01em]',
                            phone ? 'text-[17px]' : 'text-[19px]',
                        )}
                    >
                        {url}
                    </b>
                    <span className="truncate text-xs text-muted-foreground">{t(detail)}</span>
                </div>
            </div>
            <div className="flex gap-2 [&>*:first-child]:flex-1">{t(children)}</div>
        </div>
    );
}

function KeepIconAction({
    icon,
    label,
    onClick,
}: {
    icon: IconSvgElement;
    label: string;
    onClick?: () => void;
}) {
    if (!onClick) {
        return <HugeiconsIcon icon={icon} size={17} className="inline-block align-[-.15em]" />;
    }
    return (
        <button
            type="button"
            aria-label={t(label)}
            onClick={onClick}
            className={cn('inline-flex align-[-.15em] hover:text-foreground', keepActionClass)}
        >
            <HugeiconsIcon icon={icon} size={17} />
        </button>
    );
}

function KeepRecentRow({
    title,
    detail,
    faded,
    icon,
    onCopy,
}: {
    title: string;
    detail: string;
    faded?: boolean;
    icon: IconSvgElement;
    onCopy?: () => void;
}) {
    return (
        <div className={cn('flex items-center gap-2.5 py-1.5', faded && 'opacity-60')}>
            <span className="min-w-0 flex-1">
                <b className="block text-sm font-medium">{t(title)}</b>
                <span className="block truncate text-xs text-muted-foreground">{t(detail)}</span>
            </span>
            <KeepIconAction icon={icon} label={t('Copy {{a}}', { a: title })} onClick={onCopy} />
        </div>
    );
}

function KeepShortenBox({
    icon,
    big,
    placeholder,
    value,
    onValueChange,
    onSubmit,
    children,
}: {
    icon: IconSvgElement;
    big?: boolean;
    placeholder?: string;
    value: string;
    onValueChange?: (value: string) => void;
    onSubmit?: () => void;
} & Children) {
    return (
        <div
            className={cn(
                'box-border flex w-full max-w-[860px] items-center gap-2 rounded-xl border border-border-strong bg-card ps-3.5 pe-1.5 text-foreground [&>button]:h-10 [&>svg]:size-[17px] [&>svg]:flex-none',
                big
                    ? 'h-14 max-w-[620px] text-lg shadow-[0_10px_30px_-16px_rgb(0_0_0/0.35)]'
                    : 'h-12',
            )}
        >
            <HugeiconsIcon icon={icon} />
            {onValueChange ? (
                <input
                    type="text"
                    inputMode="url"
                    aria-label={t('Long link')}
                    value={value}
                    placeholder={placeholder}
                    onChange={(event) => onValueChange(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Enter') onSubmit?.();
                    }}
                    className="h-full min-w-0 flex-1 truncate bg-transparent outline-none placeholder:text-muted-foreground"
                />
            ) : (
                <span className={cn('min-w-0 flex-1 truncate', !value && 'text-muted-foreground')}>
                    {value || placeholder}
                </span>
            )}
            {t(children)}
        </div>
    );
}

function KeepErrorLine({
    icon,
    size = 'sm',
    children,
}: { icon: IconSvgElement; size?: 'sm' | 'xs' } & Children) {
    return (
        <span
            className={cn(
                'flex items-center text-destructive',
                size === 'sm' ? 'gap-1.5 text-sm' : 'gap-2 text-xs',
            )}
        >
            <HugeiconsIcon icon={icon} size={17} />
            <span>{t(children)}</span>
        </span>
    );
}

function KeepDestination({
    initial,
    title,
    detail,
}: {
    initial: string;
    title: string;
    detail: string;
}) {
    return (
        <div className="flex items-center gap-2.5 rounded-[10px] border border-border bg-card p-2.5">
            <span className="inline-flex size-[30px] flex-none items-center justify-center rounded-lg bg-[#111] text-white">
                {initial}
            </span>
            <span className="min-w-0 flex-1">
                <b className="block truncate text-sm font-medium">{t(title)}</b>
                <span className="text-xs text-muted-foreground">{t(detail)}</span>
            </span>
        </div>
    );
}

function KeepSparkline({ points, label }: { points: string; label: string }) {
    return (
        <svg viewBox="0 0 160 36" role="img" aria-label={t(label)} className="h-9 w-full">
            <polyline fill="none" stroke="var(--primary)" strokeWidth="2" points={points} />
        </svg>
    );
}

type KeepLinkRow = {
    short: string;
    site: string;
    title: string;
    clicks: string;
    left: string;
    ended?: boolean;
    selected?: boolean;
};

function KeepLinkTable({
    rows,
    copyIcon,
    moreIcon,
    onCopy,
    actions,
}: {
    rows: KeepLinkRow[];
    copyIcon: IconSvgElement;
    moreIcon: IconSvgElement;
    onCopy?: (row: KeepLinkRow) => void;
    actions?: (row: KeepLinkRow) => { label: string; danger?: boolean; onSelect: () => void }[];
}) {
    const head =
        'border-b border-border px-2.5 py-2 text-start text-label font-semibold text-muted-foreground';
    const cell = 'border-b border-border px-2.5 py-2 align-middle';
    return (
        <table className="w-full border-collapse text-sm">
            <tbody>
                <tr>
                    <th className={head}>{t('Short link')}</th>
                    <th className={head}>{t('Goes to')}</th>
                    <th className={cn(head, 'text-end')}>{t('Clicks')}</th>
                    <th className={head}>{t('Time left')}</th>
                    <th className={head} />
                </tr>
                {rows.map((row) => (
                    <tr
                        key={row.short}
                        className={cn(
                            row.ended && 'opacity-55',
                            row.selected && '[&>td]:bg-primary-soft',
                        )}
                    >
                        <td className={cell}>
                            <b>{row.short}</b>
                        </td>
                        <td className={cell}>
                            <span className="flex items-center gap-2">
                                <span className="inline-flex size-[22px] flex-none items-center justify-center rounded-md bg-secondary text-2xs font-bold">
                                    {row.site[0]}
                                </span>
                                <span className="min-w-0">
                                    <span className="block">{t(row.title)}</span>
                                    <span className="text-[11.5px] text-muted-foreground">
                                        {row.site}
                                    </span>
                                </span>
                            </span>
                        </td>
                        <td className={cn(cell, 'text-end')}>{row.clicks}</td>
                        <td className={cell}>
                            {row.ended ? (
                                <span className="inline-flex h-[22px] items-center rounded-full bg-secondary px-2 text-label font-semibold text-muted-foreground">
                                    {t('Ended')}
                                </span>
                            ) : (
                                row.left
                            )}
                        </td>
                        <td className={cn(cell, 'text-end text-muted-foreground')}>
                            <KeepIconAction
                                icon={copyIcon}
                                label={t('Copy {{a}}', { a: row.short })}
                                onClick={onCopy ? () => onCopy(row) : undefined}
                            />
                            <span className="inline-block w-2" />
                            <DropdownMenu>
                                <DropdownMenuTrigger
                                    aria-label={t('More for {{a}}', { a: row.short })}
                                    className="inline-grid size-7 cursor-pointer place-items-center rounded-md align-middle hover:bg-secondary hover:text-foreground"
                                >
                                    <HugeiconsIcon icon={moreIcon} size={17} />
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" fit>
                                    {(actions?.(row) ?? []).map((action, index, all) => (
                                        <Fragment key={action.label}>
                                            {action.danger && !all[index - 1]?.danger ? (
                                                <DropdownMenuSeparator />
                                            ) : null}
                                            <DropdownMenuItem
                                                variant={action.danger ? 'destructive' : 'default'}
                                                onSelect={action.onSelect}
                                            >
                                                {t(action.label)}
                                            </DropdownMenuItem>
                                        </Fragment>
                                    ))}
                                </DropdownMenuContent>
                            </DropdownMenu>
                        </td>
                    </tr>
                ))}
            </tbody>
        </table>
    );
}

function KeepLinkTile({
    title,
    detail,
    icon,
    onCopy,
}: {
    title: string;
    detail: string;
    icon: IconSvgElement;
    onCopy?: () => void;
}) {
    return (
        <div className="flex items-center gap-2.5 rounded-[10px] border border-border bg-card p-3">
            <span className="min-w-0 flex-1 text-xs text-muted-foreground">
                <b>{t(title)}</b>
                <br />
                <span>{t(detail)}</span>
            </span>
            <KeepIconAction icon={icon} label={t('Copy {{a}}', { a: title })} onClick={onCopy} />
        </div>
    );
}

function KeepLogo({ icon }: { icon: IconSvgElement }) {
    return (
        <span className="flex size-[26px] flex-none items-center justify-center rounded-lg bg-primary text-white">
            <HugeiconsIcon icon={icon} size={17} />
        </span>
    );
}

function KeepLoadLine({ percent }: { percent: number }) {
    return (
        <div
            role="progressbar"
            aria-valuenow={percent}
            className="h-0.5 flex-none overflow-hidden bg-secondary"
        >
            <span className="block h-full bg-primary" style={{ width: `${percent}%` }} />
        </div>
    );
}

const keepCardVariants = cva(
    'flex flex-col gap-1.5 rounded-[10px] border border-border bg-card p-3 [&>span]:text-xs [&>span]:text-muted-foreground',
    {
        variants: {
            kind: {
                pane: 'min-w-0 flex-1',
                'pane-muted': 'min-w-0 flex-1 bg-secondary',
                'made-with':
                    'flex-row items-center gap-2.5 [&>button]:text-xs [&>button]:text-muted-foreground',
                dialog: 'w-[min(400px,100%)] gap-3 p-[22px] shadow-[0_24px_50px_-20px_rgb(0_0_0/0.35)] [&>button]:h-10 [&>button]:text-xs',
                'dialog-wide':
                    'w-[min(440px,100%)] gap-3 p-[22px] shadow-[0_24px_50px_-20px_rgb(0_0_0/0.35)] [&>button]:h-10 [&>button]:text-xs',
                sheet: 'w-full gap-3 rounded-t-2xl rounded-b-none p-[22px] shadow-[0_24px_50px_-20px_rgb(0_0_0/0.35)] [&>button]:h-10 [&>button]:text-xs',
            },
        },
        defaultVariants: { kind: 'pane' },
    },
);

function KeepCard({ kind, children }: VariantProps<typeof keepCardVariants> & Children) {
    return <div className={keepCardVariants({ kind })}>{t(children)}</div>;
}

function KeepGhostPage({ blur, phone }: { blur?: boolean; phone?: boolean }) {
    const bone = (width: string, height = 12) => <KeepSkeleton width={width} height={height} />;
    return (
        <div
            aria-hidden="true"
            className={cn(
                'absolute inset-0 flex justify-center overflow-hidden',
                blur && 'opacity-55 blur-[6px]',
            )}
        >
            <div
                className={cn(
                    'grid w-[min(1040px,100%)] content-start gap-3.5',
                    phone ? 'p-5' : 'px-5 py-9',
                )}
            >
                <div className="flex gap-2">
                    {bone('120px', 20)}
                    {bone('80px', 20)}
                </div>
                {bone('42%', 30)}
                {bone('30%', 12)}
                <div className="mt-1.5 flex items-center gap-2">
                    {bone('190px', 28)}
                    <span className="flex-1" />
                    {bone('70px', 26)}
                    {bone('30px', 26)}
                </div>
                <div className={cn('flex gap-3', phone && 'flex-col')}>
                    {(phone ? [0] : [0, 1]).map((index) => (
                        <div
                            key={index}
                            className={cn(
                                'flex flex-1 flex-col gap-2.5 rounded-[10px] border border-border bg-card p-3',
                                phone ? 'h-[260px]' : 'h-[220px]',
                            )}
                        >
                            {bone('50px', 10)}
                            {bone('90%')}
                            {bone('75%')}
                            {bone('82%')}
                            {bone('60%')}
                            {bone('70%')}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}

function KeepArticle({ children }: Children) {
    return <div className="grid gap-2.5 text-[14.5px] leading-[1.6]">{t(children)}</div>;
}

function KeepParagraph({ children }: Children) {
    return <p className="m-0">{t(children)}</p>;
}

function KeepOrderedList({ children }: Children) {
    return <ol className="m-0 list-decimal ps-5">{t(children)}</ol>;
}

function KeepListItem({ children }: Children) {
    return <li>{t(children)}</li>;
}

function KeepInlineCode({ children }: Children) {
    return (
        <code className="rounded-sm bg-secondary px-[5px] py-px font-[monospace] text-[1em]">
            {children}
        </code>
    );
}

export {
    KeepArticle,
    KeepCodeEditor,
    KeepMenuField,
    KeepRouteLink,
    KeepTextButton,
    KeepCard,
    KeepGhostPage,
    KeepInlineCode,
    KeepListItem,
    KeepLoadLine,
    KeepLogo,
    KeepOrderedList,
    KeepParagraph,
    KeepDestination,
    KeepErrorLine,
    KeepLinkTable,
    KeepLinkTile,
    KeepShortenBox,
    KeepSparkline,
    KeepCallout,
    KeepLinkCard,
    KeepRecentRow,
    KeepSecretMark,
    KeepStats,
    KeepCode,
    KeepEmpty,
    KeepField,
    KeepHeading,
    KeepLayout,
    KeepLineBreak,
    KeepListRow,
    KeepNavItem,
    KeepSectionLabel,
    KeepSelectionBar,
    KeepSkeleton,
    KeepText,
    KeepTileIcon,
};
