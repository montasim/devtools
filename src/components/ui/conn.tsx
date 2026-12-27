import { Checkbox } from '@/components/ui/checkbox';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import { ViewIcon, ViewOffIcon } from '@hugeicons/core-free-icons';
import {
    useState,
    type CSSProperties,
    type KeyboardEvent,
    type KeyboardEventHandler,
    type ReactNode,
} from 'react';

import { PrefsKeyCap } from '@/components/ui/prefs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { VoiceSearch } from '@/components/ui/voice-search';
import { colorName } from '@/lib/setting-colors';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children?: ReactNode };

const SCROLLS =
    '[mask-image:linear-gradient(to_bottom,#000_calc(100%-40px),transparent)] [-webkit-mask-image:linear-gradient(to_bottom,#000_calc(100%-40px),transparent)]';

const connBoxVariants = cva('', {
    variants: {
        kind: {
            nav: 'flex w-[210px] flex-none flex-col gap-px overflow-hidden border-e border-border bg-background py-2.5',
            'nav-wide':
                'flex w-[220px] flex-none flex-col gap-px overflow-y-auto border-e border-border bg-background py-2.5',
            'search-bar': 'flex flex-none items-center gap-2 border-b border-border px-5 py-3',
            'tool-search': 'flex flex-none gap-2 border-b border-border px-5 py-2.5',
            chips: 'flex flex-none gap-2 overflow-x-auto border-b border-border px-5 py-2 [mask-image:linear-gradient(90deg,#000_85%,transparent)] [scrollbar-width:none]',
            settings: cn(
                'grid min-h-0 max-w-[820px] flex-1 auto-rows-max content-start gap-0.5 overflow-y-auto [scrollbar-width:none] px-5 pt-1.5 pb-5',
                SCROLLS,
            ),
            'settings-tablet': cn(
                'grid max-w-[820px] flex-none auto-rows-max content-start gap-0.5 px-4 pt-1.5 pb-5',
                SCROLLS,
            ),
            'settings-phone': cn(
                'grid max-w-[820px] flex-none auto-rows-max content-start gap-0.5 px-2 pt-1.5 pb-5',
                SCROLLS,
            ),
            models: cn(
                'grid max-w-[820px] flex-1 content-start gap-2 overflow-y-auto [scrollbar-width:none] px-5 py-4',
                SCROLLS,
            ),
            'models-phone': cn(
                'grid max-w-[820px] flex-1 content-start gap-2 overflow-y-auto [scrollbar-width:none] px-5 py-4',
                SCROLLS,
            ),
            keys: 'grid max-w-[860px] flex-1 content-start gap-3.5 overflow-y-auto [scrollbar-width:none] p-5',
            'keys-phone':
                'grid max-w-[860px] flex-1 content-start gap-3.5 overflow-y-auto [scrollbar-width:none] p-5',
            page: cn(
                'grid flex-1 content-start gap-3.5 overflow-y-auto [scrollbar-width:none] p-5',
                SCROLLS,
            ),
            'page-phone': cn(
                'grid flex-1 content-start gap-3.5 overflow-y-auto [scrollbar-width:none] p-5',
                SCROLLS,
            ),
            'page-open': 'grid flex-1 content-start gap-3.5 p-5',
            'page-open-phone': 'grid flex-1 content-start gap-3.5 p-5',
            columns: 'flex gap-4',
            'columns-stack': 'flex flex-col gap-4',
            stack: 'grid min-w-0 flex-1 content-start gap-3',
            wrap: 'flex flex-wrap gap-2',
            line: 'flex gap-2',
            'line-wrap': 'flex flex-wrap items-center gap-2',
            'line-center': 'flex items-center gap-2',
            'line-baseline': 'flex flex-wrap items-baseline gap-2',
            actions: 'flex flex-none gap-2',
            'shortcut-editor':
                'grid w-full max-w-[420px] gap-2.5 rounded-lg border border-border bg-secondary p-2.5',
            'editor-actions': 'flex flex-wrap items-center gap-2',
            'key-search': 'flex gap-2 px-3.5 pt-1.5 pb-2.5',
            pair: 'grid grid-cols-[1fr_1.4fr] gap-3.5',
            split: 'flex min-h-0 flex-1',
            squeeze:
                'grid [&_[data-slot=toggle-group-item]]:text-start [&_[data-slot=toggle-group-item]]:whitespace-normal',
            'split-open': 'flex flex-none',
            'grow-grid': 'grid flex-1 text-xs text-muted-foreground',
            'tool-list': cn('max-h-[400px] overflow-y-auto [scrollbar-width:none]', SCROLLS),
            'tool-list-short': cn('max-h-[260px] overflow-y-auto [scrollbar-width:none]', SCROLLS),
            'stats-top': 'flex flex-wrap items-center gap-2.5',
            'stats-title': 'grid min-w-0 gap-0.5',
            donut: 'flex flex-wrap items-center gap-[18px]',
            legend: 'grid min-w-[160px] flex-1 gap-2',
            'grid-3': 'grid gap-[3px]',
        },
    },
});

function ConnBox({ kind, children }: VariantProps<typeof connBoxVariants> & Children) {
    return <div className={connBoxVariants({ kind })}>{t(children)}</div>;
}

const connTextVariants = cva('', {
    variants: {
        kind: {
            plain: '',
            muted: 'text-muted-foreground',
            'muted-sm': 'text-sm! text-muted-foreground',
            'muted-xs': 'text-xs text-muted-foreground',
            'muted-2xs': 'text-2xs text-muted-foreground',
            strong: 'font-semibold',
            'strong-md': 'text-md font-semibold',
            'strong-lg': 'text-base font-semibold',
            'strong-16': 'text-[16px] font-semibold',
            'strong-xl': 'text-xl font-semibold',
            title: 'text-[20px] font-semibold',
            'settings-title': 'px-3.5 pt-3 pb-1.5 text-[20px] font-semibold',
            danger: 'text-[#e5484d]',
            amber: 'text-xs !text-warning',
            spacer: 'flex-1',
            grow: 'min-w-0 flex-1',
            nowrap: 'whitespace-nowrap',
            'self-center': 'self-center text-xs text-muted-foreground',
            note: 'text-xs text-muted-foreground',
            'nav-more':
                'mx-1.5 flex min-h-8 flex-none items-center rounded-lg px-3 text-muted-foreground',
            'truncate-muted':
                'overflow-hidden text-ellipsis whitespace-nowrap text-muted-foreground',
        },
    },
    defaultVariants: { kind: 'plain' },
});

function ConnText({ kind, children }: VariantProps<typeof connTextVariants> & Children) {
    return <span className={connTextVariants({ kind })}>{t(children)}</span>;
}

function ConnIcon({ icon, tone }: { icon: IconSvgElement; tone?: 'muted' | 'brand' }) {
    return (
        <HugeiconsIcon
            icon={icon}
            className={cn(
                'size-[17px] flex-none',
                tone === 'muted' && 'text-muted-foreground',
                tone === 'brand' && 'text-primary',
            )}
        />
    );
}

const connStatusVariants = cva(
    'inline-flex h-[22px] items-center gap-1 rounded-full px-2 text-label font-semibold',
    {
        variants: {
            tone: {
                neutral: 'bg-secondary text-muted-foreground',
                ok: 'bg-primary-soft text-primary-text',
                amber: 'bg-secondary text-[#ab6400]',
                danger: 'bg-secondary text-[#e5484d]',
                modified: 'h-[18px] bg-secondary text-muted-foreground',
            },
        },
        defaultVariants: { tone: 'neutral' },
    },
);

function ConnStatus({ tone, children }: VariantProps<typeof connStatusVariants> & Children) {
    return <span className={connStatusVariants({ tone })}>{t(children)}</span>;
}

function ConnSelect({
    value,
    options,
    label,
    onChange,
    width = 140,
}: {
    value: string;
    options: string[];
    label: string;
    onChange: (value: string) => void;
    width?: number;
}) {
    return (
        <Select value={value} onValueChange={onChange}>
            <SelectTrigger aria-label={t(label)} style={{ minWidth: width }}>
                <SelectValue>{value}</SelectValue>
            </SelectTrigger>
            <SelectContent>
                {options.map((option) => (
                    <SelectItem key={option} value={option}>
                        {option}
                    </SelectItem>
                ))}
            </SelectContent>
        </Select>
    );
}

function ConnCheck({
    checked,
    label,
    onChange,
}: {
    checked: boolean;
    label: string;
    onChange: (checked: boolean) => void;
}) {
    return (
        <label className="inline-flex items-center gap-1.5">
            <Checkbox checked={checked} onCheckedChange={(next) => onChange(next === true)} />{' '}
            {t(label)}
        </label>
    );
}

function ConnIconButton({
    icon,
    label,
    muted,
    onClick,
}: {
    icon: IconSvgElement;
    label: string;
    muted?: boolean;
    onClick: () => void;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <button
                    type="button"
                    aria-label={t(label)}
                    onClick={onClick}
                    className={cn(
                        'inline-flex flex-none cursor-pointer rounded-sm outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-primary-soft',
                        muted && 'text-muted-foreground',
                    )}
                >
                    <HugeiconsIcon icon={icon} className="size-[17px] flex-none" />
                </button>
            </TooltipTrigger>
            <TooltipContent side="bottom">{t(label)}</TooltipContent>
        </Tooltip>
    );
}

const SWATCH =
    'block size-[22px] cursor-pointer rounded-full outline-offset-2 focus-visible:ring-3 focus-visible:ring-primary-soft';

const swatchOutline = (on: boolean) => (on ? '2px solid var(--swatch-ring)' : 'none');

function ConnSwatches({
    label,
    paints,
    colors,
    selected,
    onSelect,
    custom,
}: {
    label?: string;
    paints: 'accent' | 'tint';
    custom?: { value: string; onChange: (color: string) => void };
    colors: string[];
    selected: number;
    onSelect: (index: number) => void;
}) {
    return (
        <span className="flex flex-wrap gap-2.5" role="radiogroup" aria-label={t(label)}>
            {colors.map((colour, index) => (
                <button
                    type="button"
                    role="radio"
                    aria-checked={index === selected}
                    key={colour}
                    aria-label={colorName(colour)}
                    title={colorName(colour)}
                    onClick={() => onSelect(index)}
                    data-swatch={index ? paints : `plain-${paints}`}
                    className={SWATCH}
                    style={
                        {
                            '--swatch': colour,
                            outline: swatchOutline(index === selected),
                        } as CSSProperties
                    }
                />
            ))}
            {custom ? (
                <label
                    title={t('Any color')}
                    data-swatch={selected < 0 ? `any-${paints}` : 'rainbow'}
                    className={cn(
                        SWATCH,
                        'relative focus-within:ring-3 focus-within:ring-primary-soft',
                    )}
                    style={
                        {
                            '--swatch': custom.value,
                            outline: swatchOutline(selected < 0),
                        } as CSSProperties
                    }
                >
                    <input
                        type="color"
                        aria-label={t('{{a}}: any color', { a: label })}
                        value={custom.value}
                        onChange={(event) => custom.onChange(event.target.value)}
                        className="absolute inset-0 size-full cursor-pointer opacity-0"
                    />
                </label>
            ) : null}
        </span>
    );
}

function ConnField({
    icon,
    grow,
    secret,
    wide,
    muted,
    truncate,
    input,
    children,
}: {
    icon?: IconSvgElement;
    grow?: boolean;
    secret?: boolean;
    wide?: boolean;
    muted?: boolean;
    truncate?: boolean;
    input?: {
        value: string;
        onChange: (value: string) => void;
        placeholder: string;
        label: string;
        onKeyDown?: KeyboardEventHandler<HTMLInputElement>;
        type?: 'text' | 'email' | 'password' | 'search';
    };
} & Children) {
    const [shown, setShown] = useState(false);
    return (
        <span
            className={cn(
                'inline-flex h-8 items-center gap-1.5 rounded-lg border border-border-strong bg-card px-[9px] text-sm whitespace-nowrap text-foreground',
                grow && 'min-w-0 flex-1',
                wide && 'min-w-[120px]',
                secret &&
                    'min-w-[180px] bg-[color-mix(in_srgb,var(--primary-text)_6%,var(--card))]',
                input && 'focus-within:border-primary',
            )}
        >
            {icon ? <HugeiconsIcon icon={icon} className="size-[17px] flex-none" /> : null}
            {input ? (
                <input
                    type={input.type === 'password' && shown ? 'text' : (input.type ?? 'text')}
                    value={input.value}
                    onKeyDown={input.onKeyDown}
                    placeholder={input.placeholder}
                    aria-label={t(input.label)}
                    onChange={(event) => input.onChange(event.target.value)}
                    className={cn(
                        'h-full min-w-0 bg-transparent text-ellipsis outline-none placeholder:text-placeholder [&::-webkit-search-cancel-button]:hidden',
                        'flex-1',
                        !grow && !secret && 'field-sizing-content',
                    )}
                />
            ) : null}
            {input?.type === 'password' ? (
                <button
                    type="button"
                    aria-label={shown ? t('Hide the password') : t('Show the password')}
                    aria-pressed={shown}
                    onClick={() => setShown(!shown)}
                    className="tap-area flex flex-none cursor-pointer items-center text-muted-foreground hover:text-foreground [&_svg]:size-[15px]"
                >
                    <HugeiconsIcon icon={shown ? ViewOffIcon : ViewIcon} />
                </button>
            ) : null}
            {input?.type === 'search' ? (
                <VoiceSearch
                    value={input.value}
                    onValueChange={input.onChange}
                    label={input.label}
                />
            ) : null}
            {input ? null : muted ? (
                <span
                    className={cn(
                        'text-muted-foreground',
                        truncate && 'overflow-hidden text-ellipsis whitespace-nowrap',
                    )}
                >
                    {t(children)}
                </span>
            ) : (
                children
            )}
        </span>
    );
}

function ConnPill({ on, onSelect, children }: { on?: boolean; onSelect?: () => void } & Children) {
    const className = cn(
        'inline-flex h-7 flex-none items-center gap-[5px] rounded-full border border-border-strong bg-card px-2.5 text-sm whitespace-nowrap',
        on && 'border-primary bg-primary-soft font-semibold text-primary-text',
    );
    return onSelect ? (
        <button
            type="button"
            aria-pressed={on}
            onClick={onSelect}
            className={cn(
                className,
                'cursor-pointer outline-none focus-visible:ring-3 focus-visible:ring-primary-soft',
            )}
        >
            {t(children)}
        </button>
    ) : (
        <span className={className}>{t(children)}</span>
    );
}

function ConnMeter({ value, wide, max }: { value: number; wide?: boolean; max?: number }) {
    return (
        <span
            role="progressbar"
            aria-valuenow={value}
            aria-valuemin={0}
            aria-valuemax={100}
            className={cn(
                'block h-1.5 overflow-hidden rounded-[3px] bg-secondary',
                wide && 'w-full',
            )}
            style={{ maxWidth: max }}
        >
            <span className="block h-full bg-primary" style={{ width: `${value}%` }} />
        </span>
    );
}

const connSectionVariants = cva(
    'text-2xs font-semibold tracking-[.06em] text-muted-foreground uppercase',
    {
        variants: {
            inset: {
                list: 'mt-1 px-3.5 pt-2.5 pb-1',
                tools: 'mt-1 flex justify-between',
                card: 'mt-1 flex justify-between pt-0',
            },
        },
        defaultVariants: { inset: 'list' },
    },
);

function ConnSection({ inset, children }: VariantProps<typeof connSectionVariants> & Children) {
    return <div className={connSectionVariants({ inset })}>{t(children)}</div>;
}

function ConnKeys({ groups, separator }: { groups: string[][]; separator?: string }) {
    return (
        <span className="inline-flex items-center gap-1 whitespace-nowrap">
            {groups.map((group, index) => (
                <span key={group.join()} className="inline-flex items-center gap-1">
                    {index ? separator : null}
                    {group.map((key) => (
                        <PrefsKeyCap key={key}>{key}</PrefsKeyCap>
                    ))}
                </span>
            ))}
        </span>
    );
}

function ConnKeyRecorder({
    keys,
    label,
    waiting,
    invalid,
    onKeyDown,
}: {
    keys: string[];
    label: string;
    waiting: boolean;
    invalid?: boolean;
    onKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}) {
    return (
        <button
            type="button"
            autoFocus
            aria-label={t('{{a}}: press the new keys', { a: label })}
            aria-invalid={invalid}
            onKeyDown={onKeyDown}
            className="flex h-10 w-full cursor-text items-center gap-2 rounded-lg border border-primary bg-card px-3 text-start outline-none focus-visible:ring-3 focus-visible:ring-primary/25 aria-invalid:border-destructive aria-invalid:focus-visible:ring-destructive/20"
        >
            <span className="size-2 flex-none rounded-full bg-destructive motion-safe:animate-pulse" />
            {waiting ? (
                <span className="text-muted-foreground">{t('Press the new keys…')}</span>
            ) : (
                <ConnKeys groups={[keys]} />
            )}
            <span className="ms-auto text-2xs text-muted-foreground">{t('Esc cancels')}</span>
        </button>
    );
}

const connCardVariants = cva(
    'flex flex-col rounded-[10px] border border-border bg-card p-3 [&>span]:text-xs [&>span]:text-muted-foreground',
    {
        variants: {
            gap: { 6: 'gap-1.5', 8: 'gap-2', 10: 'gap-2.5', 12: 'gap-3' },
            accent: { true: 'border-primary' },
            inset: { true: 'mx-3.5 my-1' },
            row: { true: 'flex-row items-center' },
            width: { side: 'w-[380px] flex-none', full: 'w-full flex-none' },
        },
        defaultVariants: { gap: 6 },
    },
);

function ConnCard({
    gap,
    accent,
    inset,
    row,
    width,
    onSelect,
    children,
}: VariantProps<typeof connCardVariants> & { onSelect?: () => void } & Children) {
    const className = connCardVariants({ gap, accent, inset, row, width });
    return onSelect ? (
        <button
            type="button"
            onClick={onSelect}
            className={cn(
                className,
                'cursor-pointer text-start outline-none hover:bg-secondary focus-visible:ring-3 focus-visible:ring-primary-soft',
            )}
        >
            {t(children)}
        </button>
    ) : (
        <div className={className}>{t(children)}</div>
    );
}

function ConnAddress({
    value,
    icon,
    narrow,
    onCopy,
}: {
    value: string;
    icon: IconSvgElement;
    narrow?: boolean;
    onCopy?: () => void;
}) {
    return (
        <span
            className={cn(
                'flex min-w-0 items-center gap-2 rounded-lg border border-border bg-canvas px-2.5 py-[7px] font-mono text-sm leading-[1.32]',
                narrow && 'max-w-[300px]',
            )}
        >
            <span className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap">
                {value}
            </span>
            {onCopy ? (
                <ConnIconButton icon={icon} label="Copy" muted onClick={onCopy} />
            ) : (
                <HugeiconsIcon
                    icon={icon}
                    className="size-[17px] flex-none text-muted-foreground"
                />
            )}
        </span>
    );
}

function ConnAppIcon({
    icon,
    colour,
    size,
}: {
    icon: IconSvgElement;
    colour: string;
    size: 'md' | 'lg';
}) {
    return (
        <span
            className={cn(
                'grid flex-none place-items-center bg-[linear-gradient(145deg,color-mix(in_srgb,var(--h)_78%,#fff),var(--h))] text-white shadow-[0_6px_14px_-6px_var(--h),0_1px_0_rgb(255_255_255/.35)_inset]',
                size === 'lg' ? 'size-[52px] rounded-[14px]' : 'size-9 rounded-[10px]',
            )}
            style={{ '--h': colour } as CSSProperties}
        >
            <HugeiconsIcon icon={icon} className="size-[52%]" />
        </span>
    );
}

function ConnTitle({ icon, size, children }: { icon?: IconSvgElement; size?: 'md' } & Children) {
    return (
        <b className={cn('font-semibold', size === 'md' && 'text-md')}>
            {icon ? (
                <>
                    <HugeiconsIcon
                        icon={icon}
                        className="inline-block size-[17px] align-[-2.55px]"
                    />{' '}
                </>
            ) : null}
            {t(children)}
        </b>
    );
}

function ConnBody({ children }: Children) {
    return (
        <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-card">{t(children)}</div>
    );
}

function ConnPageHeader({ title, detail }: { title: string; detail: string }) {
    return (
        <div className="flex flex-none flex-wrap items-center gap-2.5 border-b border-border px-5 py-3.5">
            <div className="min-w-0">
                <b className="flex items-center gap-2 text-xl font-semibold">{t(title)}</b>
                <span className="mt-0.5 block text-sm text-muted-foreground">{t(detail)}</span>
            </div>
            <span className="flex-1" />
        </div>
    );
}

function ConnFormField({ label, children }: { label: string } & Children) {
    return (
        <div className="grid gap-1 [&_span]:text-xs [&_span]:text-muted-foreground">
            <span>{t(label)}</span>
            {t(children)}
        </div>
    );
}

function ConnSecret({ children }: Children) {
    return (
        <span className="flex h-9 items-center gap-2 rounded-lg bg-secondary px-2.5 font-mono whitespace-nowrap [&_svg]:size-[17px] [&_svg]:flex-none">
            {children}
        </span>
    );
}

function ConnCode({ lines }: { lines: string[] }) {
    return (
        <div dir="ltr" className="code-text whitespace-pre text-foreground">
            {lines.map((line, index) => (
                <div key={index}>
                    <span className="inline-block w-[2.2em] text-muted-foreground opacity-60 select-none">
                        {index + 1}
                    </span>
                    {line}
                </div>
            ))}
        </div>
    );
}

function ConnTopBar({ children }: Children) {
    return (
        <div className="flex h-12 flex-none items-center gap-2 border-b border-border px-5 whitespace-nowrap">
            {t(children)}
        </div>
    );
}

const connColumnsVariants = cva(cn('min-w-0 flex-1 p-5 [column-gap:24px]', SCROLLS), {
    variants: {
        count: {
            1: 'columns-1',
            2: 'columns-2',
            3: 'min-h-0 columns-3 overflow-y-auto [scrollbar-width:none]',
        },
    },
});

function ConnColumns({ count, children }: VariantProps<typeof connColumnsVariants> & Children) {
    return (
        <div className="min-h-0 min-w-0 flex-1 overflow-y-auto">
            <div className={connColumnsVariants({ count })}>{t(children)}</div>
        </div>
    );
}

function ConnToolGroup({ name, count, children }: { name: string; count: number } & Children) {
    return (
        <div className="mb-4 grid break-inside-avoid gap-0.5">
            <ConnSection inset="tools">
                <span>{t(name)}</span>
                <span>{count}</span>
            </ConnSection>
            {t(children)}
        </div>
    );
}

function ConnTool({
    name,
    detail,
    expanded,
    onSelect,
    children,
}: { name: string; detail: string; expanded: boolean; onSelect: () => void } & Children) {
    return (
        <div
            className={cn(
                'min-w-0',
                expanded && 'my-1 rounded-md border border-border bg-card p-2.5',
            )}
        >
            <button
                type="button"
                aria-expanded={expanded}
                onClick={onSelect}
                className={cn(
                    'flex w-full min-w-0 cursor-pointer items-baseline gap-2 rounded-md text-start text-sm hover:bg-secondary focus-visible:outline-primary',
                    expanded ? 'flex-wrap' : 'px-1.5 py-1',
                )}
            >
                <code className="max-w-[58%] flex-none truncate font-mono text-xs leading-[16px] text-primary">
                    {t(name)}
                </code>
                <span className="min-w-0 truncate text-muted-foreground">{t(detail)}</span>
            </button>
            {t(children)}
        </div>
    );
}
function ConnToolOpen({
    description,
    hint,
    children,
}: { description: string; hint?: string } & Children) {
    return (
        <div className="mt-2 grid min-w-0 gap-2 text-sm">
            <span>{t(description)}</span>
            {hint && <span className="text-xs text-muted-foreground">{t(hint)}</span>}
            <div className="flex flex-wrap items-center gap-2">{t(children)}</div>
        </div>
    );
}

const STAT_COLUMNS = {
    two: 'grid-cols-2 [&>:last-child:nth-child(odd)]:col-span-2',
    three: 'grid-cols-3',
    four: 'grid-cols-4',
};

function ConnStatGrid({ columns, children }: { columns: keyof typeof STAT_COLUMNS } & Children) {
    return <div className={cn('grid gap-3', STAT_COLUMNS[columns])}>{t(children)}</div>;
}

function trendLine(points: number[]) {
    const most = Math.max(...points) || 1;
    return points
        .map((point, index) => {
            const x = (index / Math.max(1, points.length - 1)) * 100;
            return `${x.toFixed(1)},${(26 - (point / most) * 24).toFixed(1)}`;
        })
        .join(' ');
}

function ConnStatTile({
    label,
    value,
    detail,
    colour,
    points,
}: {
    label: string;
    value: string;
    detail: string;
    colour: string;
    points: number[];
}) {
    return (
        <div className="grid min-w-0 gap-1 rounded-xl border border-border bg-card p-3.5">
            <span className="text-sm text-muted-foreground">{t(label)}</span>
            <b className="text-[26px] font-semibold tracking-[-.02em]">{t(value)}</b>
            <span className="text-xs text-muted-foreground">{t(detail)}</span>
            <svg viewBox="0 0 100 28" preserveAspectRatio="none" className="h-7 w-full" aria-hidden>
                <polyline
                    fill="none"
                    stroke={colour}
                    strokeWidth="2"
                    vectorEffect="non-scaling-stroke"
                    points={trendLine(points)}
                />
            </svg>
        </div>
    );
}

function ConnCardHead({ title, children }: { title: string } & Children) {
    return (
        <span className="flex items-center">
            <b className="font-semibold">{t(title)}</b>
            <span className="flex-1" />
            <span className="text-xs text-muted-foreground">{t(children)}</span>
        </span>
    );
}

function ConnHeat({ label, rows }: { label: string; rows: { label: string; cells: number[] }[] }) {
    return (
        <div
            role="img"
            aria-label={t(label)}
            className="grid grid-cols-[30px_repeat(24,1fr)] items-center gap-[3px] text-2xs text-muted-foreground"
        >
            {rows.flatMap((row) => [
                <span key={row.label}>{t(row.label)}</span>,
                ...row.cells.map((cell, index) => (
                    <span
                        key={`${row.label}-${index}`}
                        className="block aspect-square rounded-[3px] bg-primary"
                        style={{ opacity: cell }}
                    />
                )),
            ])}
        </div>
    );
}

function ConnHeatAxis({ labels }: { labels: string[] }) {
    return (
        <span className="flex justify-between ps-[34px] text-2xs text-muted-foreground">
            {labels.map((label) => (
                <span key={label}>{t(label)}</span>
            ))}
        </span>
    );
}

function ConnCalendar({ label, cells }: { label: string; cells: number[] }) {
    return (
        <div
            role="img"
            aria-label={t(label)}
            className="grid auto-cols-[11px] grid-flow-col grid-rows-[repeat(7,11px)] gap-[3px] overflow-hidden"
        >
            {cells.map((cell, index) => (
                <span
                    key={index}
                    className="block rounded-xs bg-primary"
                    style={{ opacity: cell }}
                />
            ))}
        </div>
    );
}

function ConnScale({ steps }: { steps: number[] }) {
    return (
        <>
            {t('Less')}{' '}
            {steps.map((step) => (
                <span
                    key={step}
                    className="mx-px inline-block size-2.5 rounded-xs bg-primary align-middle"
                    style={{ opacity: step }}
                />
            ))}{' '}
            {t('More')}
        </>
    );
}

export {
    ConnAddress,
    ConnAppIcon,
    ConnBody,
    ConnBox,
    ConnPageHeader,
    ConnCard,
    ConnCheck,
    ConnCode,
    ConnColumns,
    ConnField,
    ConnFormField,
    ConnIcon,
    ConnIconButton,
    ConnKeyRecorder,
    ConnKeys,
    ConnMeter,
    ConnPill,
    ConnSecret,
    ConnSection,
    ConnSelect,
    ConnStatus,
    ConnSwatches,
    ConnText,
    ConnTitle,
    ConnTopBar,
    ConnToolGroup,
    ConnTool,
    ConnToolOpen,
    ConnStatGrid,
    ConnStatTile,
    ConnCardHead,
    ConnHeat,
    ConnHeatAxis,
    ConnCalendar,
    ConnScale,
};
