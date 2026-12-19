import {
    ArrowDown01Icon,
    ArrowDown02Icon,
    ArrowUp01Icon,
    ArrowUp02Icon,
    ArrowExpand01Icon,
    ArrowShrink01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { Dialog as DialogPrimitive } from 'radix-ui';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { motionAllowed } from '@/lib/appearance';
import { changedOps, changedRows, type DiffRow, type DiffSide } from '@/lib/diff-rows';
import { cn } from '@/lib/utils';

export type DiffLayout = 'unified' | 'side';

type Tone = 'added' | 'removed' | undefined;

const CURRENT =
    'outline-2 -outline-offset-2 outline-primary motion-safe:animate-in motion-safe:fade-in-0 motion-safe:duration-500';

const typingIn = (target: EventTarget | null) =>
    target instanceof HTMLElement &&
    (target.isContentEditable || Boolean(target.closest('input,textarea,select')));

function stepOf(event: KeyboardEvent) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey) return 0;
    if (event.altKey) return event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (typingIn(event.target)) return 0;
    return event.key === 'n' ? 1 : event.key === 'N' ? -1 : 0;
}

function IconAction({
    ref,
    label,
    icon,
    disabled,
    pressed,
    expanded,
    onClick,
}: {
    ref?: RefObject<HTMLButtonElement | null>;
    label: string;
    icon: IconSvgElement;
    disabled?: boolean;
    pressed?: boolean;
    expanded?: boolean;
    onClick?: () => void;
}) {
    return (
        <Tooltip>
            <TooltipTrigger asChild>
                <Button
                    ref={ref}
                    variant="ghost"
                    size="icon-sm"
                    aria-label={label}
                    aria-pressed={pressed}
                    aria-expanded={expanded}
                    disabled={disabled}
                    onClick={onClick}
                >
                    <HugeiconsIcon icon={icon} />
                </Button>
            </TooltipTrigger>
            <TooltipContent>{label}</TooltipContent>
        </Tooltip>
    );
}

function DiffCell({
    side,
    kind,
    which,
}: {
    side?: DiffSide;
    kind: DiffRow['kind'];
    which: 'left' | 'right';
}) {
    const tone = !side
        ? 'bg-muted'
        : kind === 'same'
          ? ''
          : which === 'left'
            ? 'bg-destructive-soft text-destructive'
            : 'bg-primary-soft text-primary-text';
    return (
        <div
            data-side={which}
            data-kind={side ? kind : 'empty'}
            className={cn('flex min-w-0', which === 'left' && 'border-r border-border', tone)}
        >
            {side ? (
                <>
                    <span
                        data-copy="skip"
                        className="w-[3.2em] flex-none pr-2 text-right text-muted-foreground opacity-60 select-none"
                    >
                        {side.no}
                    </span>
                    <span className="min-w-0 flex-1 pr-2 [overflow-wrap:anywhere] whitespace-pre-wrap">
                        {side.parts
                            ? side.parts.map((part, index) =>
                                  part.changed ? (
                                      <mark
                                          key={index}
                                          className={cn(
                                              'rounded-[2px] text-inherit',
                                              which === 'left'
                                                  ? 'bg-destructive/25'
                                                  : 'bg-primary/25',
                                          )}
                                      >
                                          {part.text}
                                      </mark>
                                  ) : (
                                      part.text
                                  ),
                              )
                            : side.text}
                    </span>
                </>
            ) : null}
        </div>
    );
}

function SideBySide({
    rows,
    names,
    starts,
    current,
    scroller,
}: {
    rows: DiffRow[];
    names: [string, string];
    starts: number[];
    current: number;
    scroller: RefObject<HTMLDivElement | null>;
}) {
    const changeOf = new Map(starts.map((row, change) => [row, change]));
    return (
        <div
            ref={scroller}
            data-layout="side"
            className="min-h-0 flex-1 overflow-auto bg-card font-mono text-xs leading-[1.75] text-foreground"
        >
            <div className="sticky top-0 z-10 grid grid-cols-2 border-b border-border bg-card font-sans text-muted-foreground">
                <span className="truncate border-r border-border px-3 py-1">{names[0]}</span>
                <span className="truncate px-3 py-1">{names[1]}</span>
            </div>
            {rows.map((row, index) => (
                <div
                    key={index}
                    data-row={index + 1}
                    data-change={changeOf.get(index)}
                    className={cn('grid grid-cols-2', changeOf.get(index) === current && CURRENT)}
                >
                    <DiffCell side={row.left} kind={row.kind} which="left" />
                    <DiffCell side={row.right} kind={row.kind} which="right" />
                </div>
            ))}
        </div>
    );
}

function DiffView({
    title = 'Changes',
    names = ['Original', 'Changed'],
    layout,
    onLayout,
    rows,
    unified,
    wrap,
    collapsed,
    onCollapse,
    actions,
}: {
    actions?: ReactNode;
    title?: string;
    names?: [string, string];
    layout: DiffLayout;
    onLayout: (next: DiffLayout) => void;
    rows: DiffRow[];
    unified: { lines: ReactNode[]; tones: Tone[]; starts?: number[] };
    wrap?: boolean;
    collapsed?: boolean;
    onCollapse?: (next: boolean) => void;
}) {
    const side = layout === 'side';
    const starts = side ? changedRows(rows) : (unified.starts ?? changedOps(rows));
    const total = starts.length;
    const [picked, setPicked] = useState(-1);
    const [full, setFull] = useState(false);
    const at = Math.min(picked, total - 1);
    const inline = useRef<HTMLDivElement>(null);
    const overlay = useRef<HTMLDivElement>(null);
    const exit = useRef<HTMLButtonElement>(null);
    const opener = useRef<HTMLButtonElement>(null);
    const go = (next: number) => {
        if (next < 0 || next >= total) return;
        setPicked(next);
        (full ? overlay : inline).current
            ?.querySelector(`[data-change="${next}"]`)
            ?.scrollIntoView({ block: 'center', behavior: motionAllowed() ? 'smooth' : 'auto' });
    };
    const step = useRef((by: number) => go(at + by));
    useEffect(() => {
        step.current = (by: number) => go(at + by);
    });
    useEffect(() => {
        const press = (event: KeyboardEvent) => {
            const by = stepOf(event);
            if (!by) return;
            event.preventDefault();
            step.current(by);
        };
        window.addEventListener('keydown', press);
        return () => window.removeEventListener('keydown', press);
    }, []);
    const heading = <b className="font-semibold text-foreground">{title}</b>;
    const view = (big: boolean) => (
        <>
            <header className="flex min-h-[34px] flex-none flex-wrap items-center gap-x-2 gap-y-1 border-b border-border px-3 py-[3px] text-xs text-muted-foreground">
                {big ? <DialogPrimitive.Title asChild>{heading}</DialogPrimitive.Title> : heading}
                <span className="flex-1" />
                <span aria-live="polite" className="whitespace-nowrap">
                    {!total
                        ? 'No changes'
                        : at < 0
                          ? `${total} ${total === 1 ? 'change' : 'changes'}`
                          : `Change ${at + 1} of ${total}`}
                </span>
                <span className="flex gap-0.5">
                    <IconAction
                        label="Previous change"
                        icon={ArrowUp02Icon}
                        disabled={at <= 0}
                        onClick={() => go(at - 1)}
                    />
                    <IconAction
                        label="Next change"
                        icon={ArrowDown02Icon}
                        disabled={at >= total - 1}
                        onClick={() => go(at + 1)}
                    />
                </span>
                <ToggleGroup
                    type="single"
                    value={layout}
                    onValueChange={(next) => next && onLayout(next as DiffLayout)}
                    aria-label="Layout"
                >
                    <ToggleGroupItem value="unified">Unified</ToggleGroupItem>
                    <ToggleGroupItem value="side">Side by side</ToggleGroupItem>
                </ToggleGroup>
                {actions}
                {onCollapse && !big ? (
                    <IconAction
                        label={collapsed ? 'Show the inputs' : 'Hide the inputs'}
                        icon={collapsed ? ArrowDown01Icon : ArrowUp01Icon}
                        expanded={!collapsed}
                        onClick={() => onCollapse(!collapsed)}
                    />
                ) : null}
                {big ? (
                    <DialogPrimitive.Close asChild>
                        <Button ref={exit} variant="ghost" size="sm">
                            <HugeiconsIcon icon={ArrowShrink01Icon} />
                            Exit full screen
                        </Button>
                    </DialogPrimitive.Close>
                ) : (
                    <IconAction
                        ref={opener}
                        label="Full screen"
                        icon={ArrowExpand01Icon}
                        onClick={() => setFull(true)}
                    />
                )}
            </header>
            {side ? (
                <SideBySide
                    rows={rows}
                    names={names}
                    starts={starts}
                    current={at}
                    scroller={big ? overlay : inline}
                />
            ) : (
                <div
                    ref={big ? overlay : inline}
                    data-layout="unified"
                    className="min-h-0 flex-1 overflow-auto bg-card p-3"
                >
                    <CodeBlock
                        lines={unified.lines}
                        tones={unified.tones}
                        wrap={wrap}
                        starts={starts}
                        current={at}
                    />
                </div>
            )}
        </>
    );
    return (
        <section data-slot="diff-view" className="flex min-h-0 min-w-0 flex-1 flex-col bg-card">
            {view(false)}
            <DialogPrimitive.Root open={full} onOpenChange={setFull}>
                <DialogPrimitive.Portal>
                    <DialogPrimitive.Content
                        aria-describedby={undefined}
                        onOpenAutoFocus={(event) => {
                            event.preventDefault();
                            exit.current?.focus();
                        }}
                        onCloseAutoFocus={(event) => {
                            event.preventDefault();
                            opener.current?.focus();
                        }}
                        data-slot="diff-full-screen"
                        className="fixed inset-0 z-50 flex flex-col bg-card outline-none motion-safe:animate-in motion-safe:duration-150 motion-safe:fade-in-0"
                    >
                        {view(true)}
                    </DialogPrimitive.Content>
                </DialogPrimitive.Portal>
            </DialogPrimitive.Root>
        </section>
    );
}

export { DiffView };
