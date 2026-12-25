import {
    ArrowDown01Icon,
    Calendar03Icon,
    Clock01Icon,
    DragDropVerticalIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ComponentProps, CSSProperties, ReactNode, Ref } from 'react';

import { cn } from '@/lib/utils';
import { said, t } from '@/lib/language';

type Children = { children: ReactNode };

const SHOWN_OPTIONS = 6;

function FormSheet({
    ref,
    title,
    submit,
    onEdit,
    children,
}: { ref: Ref<HTMLElement>; title: string; submit: string; onEdit: () => void } & Children) {
    return (
        <section
            ref={ref}
            aria-label={t('Your form')}
            className="grid h-max w-full max-w-[640px] content-start gap-2 rounded-lg border border-border bg-card p-5 phone:p-3"
        >
            <button
                type="button"
                onClick={onEdit}
                className="cursor-pointer rounded-md px-2 py-1 text-start text-xl leading-tight font-semibold break-words text-foreground outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-primary"
            >
                {t(title) || <span className="text-muted-foreground">{t('Untitled form')}</span>}
            </button>
            {t(children)}
            <span className="mx-2 mt-1 w-fit max-w-full truncate rounded-lg bg-primary px-3 py-1.5 text-sm font-medium text-primary-foreground">
                {submit}
            </span>
        </section>
    );
}

function FormDropArea({
    ref,
    over,
    children,
}: { ref: Ref<HTMLDivElement>; over: boolean } & Children) {
    return (
        <div
            ref={ref}
            className={cn(
                'flex min-h-[320px] w-full max-w-[640px] self-stretch overflow-hidden rounded-lg border-2 border-dashed border-border-strong bg-card transition-colors',
                over && 'border-primary bg-primary-soft [&_*]:bg-transparent',
            )}
        >
            {t(children)}
        </div>
    );
}

function FormCards({ children }: Children) {
    return <ul className="grid gap-1">{t(children)}</ul>;
}

function FormDropLine() {
    return <li aria-hidden className="mx-2 h-1 rounded-full bg-primary" />;
}

function FormCard({
    ref,
    place,
    label,
    selected,
    dragging,
    handle,
    grab,
    actions,
    onSelect,
    children,
}: {
    ref: Ref<HTMLLIElement>;
    place: CSSProperties;
    label: string;
    selected: boolean;
    dragging: boolean;
    handle: ComponentProps<'button'>;
    grab: ComponentProps<'button'>;
    actions: ReactNode;
    onSelect: () => void;
} & Children) {
    return (
        <li
            ref={ref}
            style={place}
            className={cn(
                'relative flex items-start gap-1 rounded-lg border border-transparent bg-card p-2 ps-0 hover:border-border-strong motion-reduce:transition-none!',
                selected && 'border-primary hover:border-primary',
                dragging && 'z-10 border-primary opacity-90 shadow-lg',
            )}
        >
            <button
                type="button"
                {...handle}
                aria-label={t('Move {{a}}', { a: label })}
                className="tap-area flex h-6 w-6 flex-none cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:outline-2 focus-visible:outline-primary active:cursor-grabbing phone:w-7"
            >
                <HugeiconsIcon icon={DragDropVerticalIcon} className="size-[17px]" />
            </button>
            <button
                type="button"
                {...grab}
                aria-label={t('Edit {{a}}', { a: label })}
                aria-pressed={selected}
                onClick={onSelect}
                className={cn(
                    'grid min-w-0 flex-1 cursor-pointer gap-1.5 rounded-md text-start text-sm text-foreground outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                    actions && '[&>:first-child]:pe-28 phone:[&>:first-child]:pe-40',
                )}
            >
                {t(children)}
            </button>
            {actions ? <div className="absolute end-2 top-2 flex gap-0.5">{actions}</div> : null}
        </li>
    );
}

function FieldName({
    kind = 'field',
    required,
    children,
}: { kind?: 'field' | 'section'; required?: boolean } & Children) {
    return (
        <span
            className={cn(
                'block min-h-6 content-center break-words',
                kind === 'section' ? 'text-md font-semibold' : 'font-medium',
            )}
        >
            {t(children)}
            {required ? <span className="text-destructive"> *</span> : null}
        </span>
    );
}

function FieldHint({ children }: Children) {
    return <span className="text-xs break-words text-muted-foreground">{t(children)}</span>;
}

const BOX_ICONS: Record<string, IconSvgElement> = {
    dropdown: ArrowDown01Icon,
    date: Calendar03Icon,
    time: Clock01Icon,
};

function FieldBox({ icon, tall, children }: { icon?: string; tall?: boolean } & Children) {
    const shown = icon ? BOX_ICONS[icon] : undefined;
    return (
        <span
            className={cn(
                'flex min-w-0 justify-between gap-2 rounded-lg border border-border-strong px-2 text-sm text-muted-foreground',
                tall ? 'h-16 items-start py-1.5' : 'h-8 items-center',
            )}
        >
            <span className="truncate">{t(children)}</span>
            {shown ? <HugeiconsIcon icon={shown} className="size-4 flex-none" /> : null}
        </span>
    );
}

function FieldMark({ round, children }: { round?: boolean } & Children) {
    return (
        <span className="flex min-w-0 items-center gap-2">
            <span
                className={cn(
                    'size-4 flex-none border border-border-strong',
                    round ? 'rounded-full' : 'rounded-[4px]',
                )}
            />
            <span className="min-w-0 break-words">{t(children)}</span>
        </span>
    );
}

function FieldMarks({ round, options }: { round: boolean; options: string[] }) {
    const more = options.length - SHOWN_OPTIONS;
    return (
        <span className="grid gap-1">
            {options.slice(0, SHOWN_OPTIONS).map((option, index) => (
                <FieldMark key={index} round={round}>
                    {option}
                </FieldMark>
            ))}
            {more > 0 ? (
                <FieldHint>
                    {t('and')} {t(more)} {t('more')}
                </FieldHint>
            ) : null}
        </span>
    );
}

function PaletteGrid({ strip, children }: { strip?: boolean } & Children) {
    return (
        <div
            role="group"
            aria-label={t('Add a field')}
            className={
                strip
                    ? 'flex flex-none [scrollbar-width:none] gap-2 overflow-x-auto border-b border-border px-5 py-2'
                    : 'grid grid-cols-2 gap-2'
            }
        >
            {t(children)}
        </div>
    );
}

function PaletteItem({
    icon,
    label,
    lifted,
    ...props
}: { icon: IconSvgElement; label: string; lifted?: boolean } & ComponentProps<'button'>) {
    return (
        <button
            type="button"
            {...said(props)}
            className={cn(
                'flex h-7 min-w-0 flex-none cursor-grab touch-manipulation items-center gap-1.5 rounded-lg border border-border-strong bg-card px-2 text-xs text-foreground transition-colors outline-none select-none hover:bg-secondary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary active:cursor-grabbing phone:h-9 phone:text-sm',
                lifted && 'w-40 cursor-grabbing border-primary shadow-lg',
            )}
        >
            <HugeiconsIcon icon={icon} className="size-4 flex-none text-muted-foreground" />
            <span className="truncate">{t(label)}</span>
        </button>
    );
}

export {
    FieldBox,
    FieldHint,
    FieldMark,
    FieldMarks,
    FieldName,
    FormCard,
    FormCards,
    FormDropArea,
    FormDropLine,
    FormSheet,
    PaletteGrid,
    PaletteItem,
};
