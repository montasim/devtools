import {
    AlertCircleIcon,
    ArrowDown01Icon,
    ArrowExpand01Icon,
    Cancel01Icon,
    CheckmarkCircle02Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import {
    DEFAULT_OPTIMIZER_OPTIONS,
    optimizeSVG,
    type SVGOptimizerOptions,
} from '@legacy/svg-optimizer/utils/optimizer';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Segmented } from '@/components/ui/segmented';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { formatBytes, highlight } from '@/features/json/engine';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import {
    Empty,
    Motion,
    Panel,
    SPLIT,
    SplitDownload,
    TextPane,
} from '@/features/security/components/security-ui';
import { imageFormats } from '@/features/security/components/text-formats';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';

import { useIncomingFile } from '@/features/library/file-handoff';
import { usePreference } from '../preferences';
import { Chips, NumberField, Section, ValueRows, type ValueRow } from './kit';

const bytes = (s: string) => new TextEncoder().encode(s).length;
/** As an image (scripts in an SVG never run in an <img>). */
const dataUrl = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
const CHECKER =
    'bg-[length:16px_16px] bg-[linear-gradient(45deg,#e2e8f0_25%,transparent_25%),linear-gradient(-45deg,#e2e8f0_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#e2e8f0_75%),linear-gradient(-45deg,transparent_75%,#e2e8f0_75%)] bg-[position:0_0,0_8px,8px_-8px,-8px_0] bg-white dark:bg-[linear-gradient(45deg,#27272a_25%,transparent_25%),linear-gradient(-45deg,#27272a_25%,transparent_25%),linear-gradient(45deg,transparent_75%,#27272a_75%),linear-gradient(-45deg,transparent_75%,#27272a_75%)] dark:bg-zinc-900';

const STEPS: { key: keyof SVGOptimizerOptions; label: string; title: string }[] = [
    { key: 'removeComments', label: 'Comments', title: '<!-- … -->' },
    {
        key: 'removeMetadata',
        label: 'Metadata',
        title: '<metadata>, <title> and <desc> from editors',
    },
    {
        key: 'removeEditorData',
        label: 'Editor data',
        title: 'Inkscape, Illustrator and Sketch attributes',
    },
    {
        key: 'removeEmptyContainers',
        label: 'Empty groups',
        title: '<g></g> and <defs></defs> with nothing inside',
    },
    {
        key: 'removeXmlInstruction',
        label: 'XML declaration',
        title: '<?xml … ?> (browsers don’t need it)',
    },
    { key: 'removeDocType', label: 'Doctype', title: '<!DOCTYPE svg …>' },
];

/** Size, viewBox and element count, or why the SVG can't be read. */
function inspect(svg: string): { rows: ValueRow[]; error: string } {
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml');
    const err = doc.querySelector('parsererror');
    if (err) return { rows: [], error: (err.textContent ?? 'Not valid SVG').split('\n')[0] };
    const root = doc.documentElement;
    if (root.tagName.toLowerCase() !== 'svg')
        return { rows: [], error: 'The root element is not <svg>' };
    const attr = (n: string) => root.getAttribute(n);
    return {
        error: '',
        rows: [
            {
                label: 'Width',
                value: attr('width') ?? 'not set (fills its container)',
                plain: !attr('width'),
            },
            {
                label: 'Height',
                value: attr('height') ?? 'not set (fills its container)',
                plain: !attr('height'),
            },
            { label: 'viewBox', value: attr('viewBox') ?? 'not set', plain: !attr('viewBox') },
            { label: 'Elements', value: String(root.querySelectorAll('*').length + 1) },
            { label: 'Size', value: formatBytes(bytes(svg)) },
        ],
    };
}

function Optimize({ operation }: { operation: Operation }) {
    const [svg, setSvg] = usePreference('svg.text', '');
    useIncomingFile('svg-optimize', (file) => void file.text().then(setSvg));
    const [opts, setOpts] = usePreference<SVGOptimizerOptions>(
        'svg.options',
        DEFAULT_OPTIMIZER_OPTIONS,
    );
    const input = useDeferredValue(svg);
    const [view, setView] = useState<'before' | 'after'>('after');
    const result = useMemo(() => {
        if (!input.trim()) return null;
        try {
            return { out: optimize(input, { ...DEFAULT_OPTIMIZER_OPTIONS, ...opts }), error: '' };
        } catch (e) {
            return { out: '', error: (e as Error).message.split('\n')[0] || 'Not valid SVG' };
        }
    }, [input, opts]);
    const before = bytes(input);
    const after = result?.out ? bytes(result.out) : 0;
    const saved = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;

    const { publish } = operation;
    useEffect(() => {
        publish(
            result?.out
                ? {
                      cards: [
                          {
                              label: 'Optimized SVG',
                              text: result.out,
                              detail: `${formatBytes(before)} → ${formatBytes(after)} · ${saved}% smaller`,
                          },
                      ],
                      text: result.out,
                  }
                : undefined,
        );
    }, [after, before, publish, result, saved]);

    const set = (key: keyof SVGOptimizerOptions, value: boolean | number) =>
        setOpts({ ...opts, [key]: value });
    const selected = STEPS.filter(({ key }) => opts[key]).length;
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Your SVG"
                text={svg}
                setText={setSvg}
                placeholder="Paste SVG markup, or drop an .svg file"
                onFileDrop={(file) => void file.text().then(setSvg)}
                settings={
                    <>
                        <Popover>
                            <PopoverTrigger asChild>
                                <Button size="sm" variant="outline">
                                    Remove
                                    <span className="text-slate-500 dark:text-slate-400">
                                        {selected} selected
                                    </span>
                                    <HugeiconsIcon icon={ArrowDown01Icon} aria-hidden />
                                </Button>
                            </PopoverTrigger>
                            <PopoverContent
                                aria-label="SVG removal options"
                                className="w-56 max-w-[calc(100vw-24px)] max-h-(--radix-popover-content-available-height) overflow-y-auto p-1.5"
                            >
                                {STEPS.map(({ key, label, title }) => (
                                    <label
                                        key={key}
                                        title={title}
                                        className="flex min-h-8 cursor-pointer items-center gap-2 rounded-md px-2 text-sm hover:bg-slate-100 focus-within:bg-slate-100 dark:hover:bg-white/5 dark:focus-within:bg-white/5"
                                    >
                                        <Checkbox
                                            checked={!!opts[key]}
                                            onCheckedChange={(checked) =>
                                                set(key, checked === true)
                                            }
                                        />
                                        {label}
                                    </label>
                                ))}
                            </PopoverContent>
                        </Popover>
                        <NumberField
                            label="Decimals"
                            value={opts.precision}
                            onChange={(v) =>
                                set('precision', Math.max(0, Math.min(8, Math.round(v))))
                            }
                            min={0}
                            width="w-16"
                        />
                        <label
                            className="flex cursor-pointer items-center gap-1.5 text-xs whitespace-nowrap"
                            title="Indent the result instead of one line"
                        >
                            <Checkbox
                                checked={opts.beautify}
                                onCheckedChange={(c) => set('beautify', c === true)}
                            />
                            Pretty print
                        </label>
                    </>
                }
            />
            <Panel
                fill
                title="Optimized"
                actions={
                    result?.out && (
                        <>
                            <Chips
                                label="Show"
                                value={view}
                                onChange={setView}
                                items={[
                                    { value: 'before', label: 'Before' },
                                    { value: 'after', label: 'After' },
                                ]}
                            />
                            <FullScreenDrawing
                                versions={{ Before: input, After: result.out }}
                                initial={view === 'after' ? 'After' : 'Before'}
                            />
                            <ResultActions operation={operation} filename="optimized.svg" />
                        </>
                    )
                }
            >
                <Motion
                    motionKey={!result ? 'empty' : result.error ? 'error' : 'ok'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!result ? (
                        <Empty task="svg-optimize" title="The smaller SVG will appear here">
                            Paste SVG markup on the left or drop a file. Editor leftovers, comments
                            and long decimals are removed; the drawing stays the same.
                        </Empty>
                    ) : result.error ? (
                        <div className="p-4">
                            <ToolError message={`This isn’t valid SVG: ${result.error}`} />
                        </div>
                    ) : (
                        <OptimizeResult
                            input={input}
                            out={result.out}
                            options={{ ...DEFAULT_OPTIMIZER_OPTIONS, ...opts }}
                            view={view}
                        />
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

const BACKGROUNDS = [
    { value: 'checker', label: 'Checker' },
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
] as const;
type Background = (typeof BACKGROUNDS)[number]['value'];

/** Draw the SVG on a canvas (2× its size, at least 512px wide) as a PNG. */
async function drawPng(svg: string): Promise<Blob> {
    const img = new Image();
    img.src = dataUrl(svg);
    await img.decode();
    const w = img.naturalWidth || 300;
    const h = img.naturalHeight || 150;
    const scale = Math.max(2, 512 / w);
    const canvas = Object.assign(document.createElement('canvas'), {
        width: Math.round(w * scale),
        height: Math.round(h * scale),
    });
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, 'image/png'));
    if (!blob) throw new Error('Couldn’t draw the image');
    return blob;
}

function Preview({ operation }: { operation: Operation }) {
    const [svg, setSvg] = usePreference('svg.text', '');
    const [bg, setBg] = usePreference<Background>('svg.preview.bg', 'checker');
    const input = useDeferredValue(svg);
    const info = useMemo(() => (input.trim() ? inspect(input) : null), [input]);

    const { publish } = operation;
    useEffect(() => {
        publish(
            info && !info.error
                ? { cards: info.rows.map((r) => ({ label: r.label, text: r.value })), text: input }
                : undefined,
        );
    }, [info, input, publish]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Your SVG"
                text={svg}
                setText={setSvg}
                placeholder="Paste SVG markup, or drop an .svg file"
                onFileDrop={(file) => void file.text().then(setSvg)}
            />
            <Panel
                fill
                title="Preview"
                actions={
                    info &&
                    !info.error && (
                        <>
                            <Chips
                                label="Background"
                                value={bg}
                                onChange={setBg}
                                items={BACKGROUNDS}
                            />
                            <FullScreenDrawing
                                versions={{ Drawing: input }}
                                initial="Drawing"
                                bg={bg}
                            />
                            <SplitDownload
                                formats={imageFormats({
                                    svg: input,
                                    png: () => drawPng(input),
                                    base: 'image',
                                    title: 'SVG',
                                    first: 'svg',
                                })}
                            />
                        </>
                    )
                }
            >
                <Motion
                    motionKey={!info ? 'empty' : info.error ? 'error' : 'ok'}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!info ? (
                        <Empty task="svg-preview" title="Your drawing will appear here">
                            Paste SVG markup on the left or drop a file, then check it on light,
                            dark and transparent backgrounds. Save it as PNG or SVG.
                        </Empty>
                    ) : info.error ? (
                        <div className="p-4">
                            <ToolError message={`This isn’t valid SVG: ${info.error}`} />
                        </div>
                    ) : (
                        <>
                            <div
                                className={cn(
                                    'm-4 grid min-h-64 flex-1 place-items-center rounded-lg border border-slate-200 p-6 dark:border-white/10',
                                    bg === 'checker'
                                        ? CHECKER
                                        : bg === 'light'
                                          ? 'bg-white'
                                          : 'bg-zinc-900',
                                )}
                            >
                                <img
                                    src={dataUrl(input)}
                                    alt="Your SVG"
                                    className="max-h-80 max-w-full"
                                />
                            </div>
                            <ValueRows
                                rows={info.rows}
                                className="border-t border-slate-200 dark:border-white/10"
                            />
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

export default function SvgOptimizer({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'svg-preview' ? (
        <Preview operation={operation} />
    ) : (
        <Optimize operation={operation} />
    );
}

/** The optimizer, plus what it misses: comments outside <svg>, and decimals outside path data. */
function optimize(input: string, options: SVGOptimizerOptions): string {
    let out = optimizeSVG(input, options);
    if (options.removeComments) out = out.replace(/<!--[\s\S]*?-->\s*/g, '');
    if (options.precision >= 0)
        out = out.replace(
            /(\s[\w:-]+)="(-?\d*\.\d+)"/g,
            (_, name: string, n: string) =>
                `${name}="${String(Number(Number(n).toFixed(options.precision)))}"`,
        );
    return out;
}

/** Bytes each step removed: the result with that one step turned off, minus the result. */
function savings(input: string, out: string, options: SVGOptimizerOptions) {
    const size = bytes(out);
    const rows: { label: string; bytes: number }[] = [];
    const without = (o: Partial<SVGOptimizerOptions>) => {
        try {
            return bytes(optimize(input, { ...options, ...o })) - size;
        } catch {
            return 0;
        }
    };
    for (const s of STEPS)
        if (options[s.key]) rows.push({ label: s.label, bytes: without({ [s.key]: false }) });
    if (options.precision >= 0)
        rows.push({
            label: `Decimals past ${options.precision}`,
            bytes: without({ precision: -1 }),
        });
    const named = rows.reduce((n, r) => n + Math.max(0, r.bytes), 0);
    const spaces = bytes(input) - size - named;
    if (spaces > 0) rows.push({ label: 'Spaces and line breaks', bytes: spaces });
    return rows.filter((r) => r.bytes > 0).sort((a, b) => b.bytes - a.bytes);
}

/** Draw both at the same size and compare pixels: proof the drawing didn't change. */
async function differingPixels(a: string, b: string): Promise<number> {
    const draw = async (svg: string) => {
        const img = new Image();
        img.src = dataUrl(svg);
        await img.decode();
        const c = Object.assign(document.createElement('canvas'), { width: 160, height: 160 });
        const ctx = c.getContext('2d')!;
        ctx.drawImage(img, 0, 0, 160, 160);
        return ctx.getImageData(0, 0, 160, 160).data;
    };
    const [x, y] = await Promise.all([draw(a), draw(b)]);
    let differ = 0;
    for (let i = 0; i < x.length; i += 4) {
        const d =
            Math.abs(x[i] - y[i]) +
            Math.abs(x[i + 1] - y[i + 1]) +
            Math.abs(x[i + 2] - y[i + 2]) +
            Math.abs(x[i + 3] - y[i + 3]);
        if (d > 24) differ++;
    }
    return differ / (x.length / 4);
}

/** Size kept and removed, the drawing (checked to match), where the bytes went, the markup. */
function OptimizeResult({
    input,
    out,
    options,
    view,
}: {
    input: string;
    out: string;
    options: SVGOptimizerOptions;
    /** Which drawing to show (picked in the panel header). */
    view: 'before' | 'after';
}) {
    const before = bytes(input);
    const after = bytes(out);
    const pct = before ? Math.max(0, Math.round((1 - after / before) * 100)) : 0;
    // The pixel check, for the pair it was run on (a new pair shows "Comparing…" until it's done)
    const [check, setCheck] = useState<{ pair: string; differ: number | null }>({
        pair: '',
        differ: null,
    });
    const pair = `${input}\u0000${out}`;
    useEffect(() => {
        let live = true;
        differingPixels(input, out).then(
            (differ) => live && setCheck({ pair, differ }),
            () => live && setCheck({ pair, differ: null }),
        );
        return () => {
            live = false;
        };
    }, [input, out, pair]);
    const differ = check.pair === pair ? check.differ : undefined;
    const rows = useMemo(() => savings(input, out, options), [input, options, out]);
    const most = rows[0]?.bytes ?? 1;

    return (
        <>
            <section aria-label="Drawing">
                <div className="grid gap-2 p-4">
                    <div
                        className={cn(
                            'grid h-44 place-items-center rounded-lg border border-slate-200 p-4 dark:border-white/10',
                            CHECKER,
                        )}
                    >
                        <img
                            key={view}
                            src={dataUrl(view === 'after' ? out : input)}
                            alt={`The drawing ${view} optimizing`}
                            className="sec-swap max-h-full max-w-full"
                        />
                    </div>
                    {/* Rounding moves edges by a fraction of a pixel: under 1% is anti-aliasing, not a change */}
                    <p
                        className={cn(
                            'flex items-center gap-1.5 text-xs',
                            differ === undefined || differ === null
                                ? 'text-slate-500 dark:text-slate-400'
                                : differ < 0.01
                                  ? 'text-brand-700 dark:text-brand-300'
                                  : 'text-amber-700 dark:text-amber-300',
                        )}
                    >
                        <HugeiconsIcon
                            icon={
                                differ && differ >= 0.01 ? AlertCircleIcon : CheckmarkCircle02Icon
                            }
                            size={14}
                        />
                        {differ === undefined
                            ? 'Comparing the two drawings…'
                            : differ === null
                              ? 'Couldn’t compare the drawings (an external image or font?)'
                              : differ === 0
                                ? 'Renders exactly the same as before'
                                : differ < 0.01
                                  ? 'Looks the same: only edges moved by a fraction of a pixel'
                                  : `${Math.round(differ * 100)}% of the drawing changed: try more decimals`}
                    </p>
                </div>
            </section>
            {/* One line: the new size, how much of the old one is left, and the saving */}
            <div className="flex items-center gap-3 border-t border-slate-200 px-4 py-3 dark:border-white/10">
                <p className="shrink-0 text-sm whitespace-nowrap">
                    <span className="font-semibold text-slate-900 tabular-nums dark:text-white">
                        {formatBytes(after)}
                    </span>
                    <span className="text-slate-500 dark:text-slate-400">
                        {' '}
                        of {formatBytes(before)}
                    </span>
                </p>
                <div
                    className="h-1.5 min-w-12 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
                    title={`Kept ${100 - pct}%, removed ${pct}%`}
                >
                    <span
                        className="block h-full rounded-full bg-brand-500 transition-[width] duration-500"
                        style={{ width: `${100 - pct}%` }}
                    />
                </div>
                <span className="shrink-0 rounded-full bg-brand-50 px-2 py-0.5 text-xs font-semibold whitespace-nowrap text-brand-700 tabular-nums dark:bg-brand-500/10 dark:text-brand-300">
                    −{pct}% · {formatBytes(before - after)}
                </span>
            </div>
            {rows.length > 0 && (
                <Section title="Where the bytes went">
                    <ul className="sec-cascade grid gap-2.5 p-4">
                        {rows.map((r) => (
                            <li
                                key={r.label}
                                className="sec-row grid grid-cols-[10rem_1fr_4.5rem] items-center gap-3 text-sm"
                            >
                                <span className="truncate text-slate-700 dark:text-slate-200">
                                    {r.label}
                                </span>
                                <span className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                                    <span
                                        className="block h-full rounded-full bg-brand-400"
                                        style={{ width: `${(r.bytes / most) * 100}%` }}
                                    />
                                </span>
                                <span className="text-right text-xs text-slate-500 tabular-nums">
                                    −{formatBytes(r.bytes)}
                                </span>
                            </li>
                        ))}
                    </ul>
                </Section>
            )}
            <Section title="Markup" actions={<CopyChip text={out} what="optimized SVG" iconOnly />}>
                <pre
                    className="ws-scroll max-h-80 overflow-auto p-4 font-mono text-xs leading-relaxed break-all whitespace-pre-wrap"
                    // highlight() escapes the text before colouring it
                    dangerouslySetInnerHTML={{ __html: highlight(out, 'xml') }}
                />
            </Section>
        </>
    );
}

/**
 * The drawing as large as the window allows, on the background you pick; with Before / After when
 * there are two versions. Esc or ✕ closes it.
 */
function FullScreenDrawing({
    versions,
    initial,
    bg: startBg = 'checker',
}: {
    versions: Record<string, string>;
    initial: string;
    bg?: Background;
}) {
    const [open, setOpen] = useState(false);
    const [shown, setShown] = useState(initial);
    const [bg, setBg] = useState<Background>(startBg);
    const names = Object.keys(versions);
    return (
        <Dialog
            open={open}
            onOpenChange={(o) => {
                setOpen(o);
                if (o) {
                    setShown(initial);
                    setBg(startBg);
                }
            }}
        >
            <DialogTrigger asChild>
                <Button
                    variant="primary"
                    size="icon-sm"
                    title="Full screen"
                    aria-label="Full screen"
                >
                    <HugeiconsIcon icon={ArrowExpand01Icon} size={14} />
                </Button>
            </DialogTrigger>
            <DialogContent
                showClose={false}
                data-parts="custom"
                className="flex h-[min(92dvh,960px)] w-[min(96vw,1280px)] max-w-none flex-col overflow-hidden p-0"
            >
                {/* One bar: what you're looking at, how to look at it, and ✕, all on one line */}
                <div className="flex h-14 shrink-0 items-center gap-3 border-b border-slate-200 pr-2 pl-4 dark:border-white/10">
                    <DialogTitle className="flex min-w-0 items-baseline gap-2">
                        <span className="truncate">Drawing</span>
                        <span className="text-xs font-normal text-slate-500 tabular-nums max-sm:hidden dark:text-slate-400">
                            {formatBytes(bytes(versions[shown]))}
                        </span>
                    </DialogTitle>
                    <span className="flex-1" />
                    {names.length > 1 && (
                        <Segmented
                            variant="options"
                            ariaLabel="Show"
                            value={shown}
                            onChange={setShown}
                            items={names.map((n) => ({ value: n, label: n }))}
                        />
                    )}
                    <div
                        role="radiogroup"
                        aria-label="Background"
                        className="flex items-center gap-0.5 rounded-lg border border-slate-200 bg-slate-50 p-0.5 dark:border-white/10 dark:bg-white/5"
                    >
                        {BACKGROUNDS.map((b) => (
                            <button
                                key={b.value}
                                type="button"
                                role="radio"
                                aria-checked={bg === b.value}
                                aria-label={`${b.label} background`}
                                title={`${b.label} background`}
                                onClick={() => setBg(b.value)}
                                className="grid size-7 place-items-center rounded-md hover:bg-white focus-visible:outline-2 focus-visible:outline-brand-500 aria-checked:bg-white aria-checked:shadow-xs dark:hover:bg-zinc-700 dark:aria-checked:bg-zinc-700"
                            >
                                <span
                                    className={cn(
                                        'size-4 rounded-full ring-1 ring-slate-300 dark:ring-white/20',
                                        b.value === 'checker'
                                            ? 'bg-[length:6px_6px] bg-[linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%),linear-gradient(45deg,#cbd5e1_25%,transparent_25%,transparent_75%,#cbd5e1_75%)] bg-[position:0_0,3px_3px] bg-white'
                                            : b.value === 'light'
                                              ? 'bg-white'
                                              : 'bg-zinc-900',
                                    )}
                                />
                            </button>
                        ))}
                    </div>
                    <span
                        aria-hidden
                        className="h-5 w-px bg-slate-200 max-sm:hidden dark:bg-white/10"
                    />
                    <DialogClose
                        aria-label="Close"
                        className="grid size-9 shrink-0 place-items-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5 dark:hover:text-white"
                    >
                        <HugeiconsIcon icon={Cancel01Icon} size={18} />
                    </DialogClose>
                </div>
                <div
                    className={cn(
                        'relative min-h-0 flex-1 overflow-hidden',
                        bg === 'checker' ? CHECKER : bg === 'light' ? 'bg-white' : 'bg-zinc-900',
                    )}
                >
                    <img
                        key={shown}
                        src={dataUrl(versions[shown])}
                        alt={`The drawing${shown === 'Drawing' ? '' : `, ${shown.toLowerCase()}`}`}
                        // Fills the stage, scaled to fit (an SVG without a size fills it all)
                        className="sec-swap absolute inset-0 h-full w-full object-contain p-8"
                    />
                </div>
            </DialogContent>
        </Dialog>
    );
}
