import type { ReactNode } from 'react';

import {
    isSingleTask,
    keepsInLibrary,
    TASKS,
    type TaskId,
    toolOf,
    toolOrder,
} from '@/features/json/tasks/registry';
import { cn } from '@/lib/utils';

import { Bar, SPLIT } from './layout';

/*
 * Loading outlines for the security pages. Each page gets its own, built from the same parts as the
 * real page at the real sizes (measured at 1440px): outlined buttons are outlined boxes, dropdowns
 * have their chevron, the editor has its gutter and status line — so nothing moves when the page lands.
 */

const LINE = 'border-slate-200 dark:border-white/10';
const SHELL = cn(
    'flex min-h-0 min-w-0 flex-col overflow-hidden rounded-xl border bg-white shadow-soft dark:bg-zinc-900',
    LINE,
);

/** One grey placeholder shape. Width and height in px (or any CSS length). */
function Bone({ w, h = 10, className }: { w?: number | string; h?: number; className?: string }) {
    return (
        <span
            aria-hidden
            className={cn('sk block shrink-0 rounded-full', className)}
            style={{ width: w, height: h }}
        />
    );
}

/** An outlined action button (Copy, Download, Generate…), or a quiet one (Sample, Import, Clear). */
function Btn({
    w,
    h = 32,
    icon = true,
    quiet = false,
}: {
    w: number;
    h?: number;
    icon?: boolean;
    quiet?: boolean;
}) {
    return (
        <span
            aria-hidden
            className={cn(
                'flex shrink-0 items-center gap-1.5 px-2.5',
                quiet ? 'rounded-md' : cn('rounded-lg border', LINE),
            )}
            style={{ width: w, height: h }}
        >
            {icon && <Bone w={14} h={14} className="rounded" />}
            <Bone h={8} className="flex-1" />
        </span>
    );
}

/** Download with its ▾ for more formats, one outline in two halves. */
function SplitBtn() {
    return (
        <span aria-hidden className={cn('flex h-8 shrink-0 rounded-lg border', LINE)}>
            <span className="flex w-[100px] items-center gap-1.5 px-2.5">
                <Bone w={14} h={14} className="rounded" />
                <Bone h={8} className="flex-1" />
            </span>
            <span className={cn('grid w-[26px] place-items-center border-l', LINE)}>
                <Bone w={8} h={6} />
            </span>
        </span>
    );
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-slate-200 dark:bg-white/10" />;

/** A labelled dropdown as in the bars: the label, then the outlined box with its text and chevron. */
function Select({ label, w }: { label?: number; w: number }) {
    return (
        <span aria-hidden className="flex shrink-0 items-center gap-2">
            {label && <Bone w={label} h={8} />}
            <span
                className={cn('flex h-8 items-center gap-2 rounded-lg border px-2.5', LINE)}
                style={{ width: w }}
            >
                <Bone h={8} className="flex-1" />
                <Bone w={8} h={6} />
            </span>
        </span>
    );
}

/** A checkbox and its label. */
function Check({ w }: { w: number }) {
    return (
        <span aria-hidden className="flex shrink-0 items-center gap-1.5">
            <span className={cn('size-3.5 rounded-[4px] border', LINE)} />
            <Bone w={w} h={8} />
        </span>
    );
}

/** A slider: its label, the track and the number. */
function Range({ labelW }: { labelW: number }) {
    return (
        <span aria-hidden className="flex shrink-0 items-center gap-2">
            <Bone w={labelW} h={8} />
            <span className="relative flex w-36 items-center">
                <Bone h={4} className="w-full" />
                <span className="sk absolute left-2 size-3.5 rounded-full" />
            </span>
            <Bone w={16} h={8} />
        </span>
    );
}

/** The tinted search / password box of a bar: icon, placeholder, and the eye for passwords. */
function Field({ className, eye = false }: { className?: string; eye?: boolean }) {
    return (
        <span
            aria-hidden
            className={cn(
                'flex h-[38px] min-w-0 flex-1 basis-full items-center gap-2 rounded-lg border bg-slate-50 px-2.5 sm:basis-auto dark:bg-white/5',
                LINE,
                className,
            )}
        >
            <Bone w={16} h={16} className="rounded" />
            <Bone h={8} className="w-2/5" />
            {eye && <Bone w={16} h={12} className="ml-auto rounded" />}
        </span>
    );
}

/** A card that fills the page, starting with a Bar. */
function CardShell({ children }: { children: ReactNode }) {
    return <div className={cn(SHELL, 'h-full min-h-[360px]')}>{children}</div>;
}

/** A titled panel: the 44px header (title, then actions at the right) over its body. */
function PanelShell({
    titleW,
    actions,
    children,
}: {
    titleW: number;
    actions?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className={SHELL}>
            <div className={cn('flex h-11 shrink-0 items-center gap-2 border-b px-4', LINE)}>
                <Bone w={titleW} h={10} />
                {actions && <span className="ml-auto flex items-center gap-2">{actions}</span>}
            </div>
            <div className="ws-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">{children}</div>
        </div>
    );
}

/**
 * The "will appear here" state, element for element: a 56px icon tile, the title on its 24px line
 * (16px below), then the text lines (20px each, 4px below), centred in a box of max-w-sm. In a card
 * it sits in the same scrolling area as the real one, so the centre (and its scrollbar room) match.
 */
function EmptyState({
    lines = 2,
    card = false,
    sample = true,
}: {
    lines?: number;
    card?: boolean;
    /** The "Try it with sample data" button (207×36, 24px below), as every security empty state has. */
    sample?: boolean;
}) {
    const state = (
        <div className="grid min-h-0 flex-1 place-items-center p-8">
            <div className="flex w-full max-w-sm flex-col items-center">
                <span className="sk size-14 rounded-2xl" />
                <span className="mt-4 flex h-6 w-full items-center justify-center">
                    <Bone w={240} h={14} />
                </span>
                <span className="mt-1 grid w-full">
                    {Array.from({ length: lines }, (_, i) => (
                        <span key={i} className="flex h-5 items-center justify-center">
                            <Bone
                                h={9}
                                className={
                                    i === 0 ? 'w-full' : i === lines - 1 ? 'w-1/2' : 'w-11/12'
                                }
                            />
                        </span>
                    ))}
                </span>
                {sample && (
                    <span
                        className={cn(
                            'mt-6 flex h-9 w-[207px] items-center gap-2 rounded-lg border px-4',
                            LINE,
                        )}
                    >
                        <Bone w={14} h={14} className="rounded" />
                        <Bone h={8} className="flex-1" />
                    </span>
                )}
            </div>
        </div>
    );
    return card ? (
        <div className="ws-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">{state}</div>
    ) : (
        state
    );
}

/** The input editor: title and quiet buttons, a gutter beside the placeholder, then the status line. */
function Editor({
    titleW,
    lines,
    top,
    sample = true,
}: {
    titleW: number;
    lines: number[];
    top?: ReactNode;
    sample?: boolean;
}) {
    return (
        <div className={SHELL}>
            {top}
            <div className={cn('flex h-11 shrink-0 items-center gap-2 border-b pr-2 pl-4', LINE)}>
                <Bone w={titleW} h={10} />
                <span className="ml-auto flex items-center gap-2">
                    {sample && <Btn w={83} quiet />}
                    <Btn w={58} quiet icon={false} />
                    <Btn w={70} quiet />
                </span>
            </div>
            <div className="flex min-h-0 flex-1">
                <div className={cn('w-11 shrink-0 border-r pt-3.5 pr-3', LINE)}>
                    <Bone w={7} h={8} className="ml-auto" />
                </div>
                <div className="grid flex-1 content-start gap-3 px-3 pt-3.5">
                    {lines.map((w, i) => (
                        <Bone key={i} h={8} w={`${w}%`} />
                    ))}
                </div>
            </div>
            <div className={cn('flex h-[33px] shrink-0 items-center gap-3 border-t px-4', LINE)}>
                <Bone w={14} h={14} className="rounded" />
                <Bone w={64} h={8} />
                <span className="ml-auto flex items-center gap-2">
                    <span className={cn('size-3.5 rounded-[4px] border', LINE)} />
                    <Bone w={56} h={8} />
                </span>
            </div>
        </div>
    );
}

/** One line of 14px text (20px tall), as a bone of the text's width. */
const TextLine = ({ w }: { w: number }) => (
    <span className="flex h-5 items-center">
        <Bone w={w} h={10} />
    </span>
);

/** A form field of the panels: its label, then a 40px box (with Show for passwords). */
function FormField({
    labelW,
    h = 40,
    show = false,
    select = false,
}: {
    labelW: number;
    h?: number;
    show?: boolean;
    /** A dropdown: its value and chevron inside the box. */
    select?: boolean;
}) {
    return (
        <div className="grid gap-1.5">
            <TextLine w={labelW} />
            {/* Passwords use the tinted box with its lock and eye, like every password field */}
            {show ? (
                <Field eye className="sm:basis-full" />
            ) : (
                <div className="flex items-center gap-2">
                    <span
                        className={cn(
                            'flex flex-1 items-center gap-2 rounded-lg border px-3',
                            LINE,
                        )}
                        style={{ height: h }}
                    >
                        {select && (
                            <>
                                <Bone w={52} h={8} />
                                <Bone w={8} h={6} className="ml-auto" />
                            </>
                        )}
                    </span>
                </div>
            )}
        </div>
    );
}

/** A grey code block (request and response examples). */
const CodeBlock = ({ h }: { h: number }) => (
    <div
        className="grid content-center gap-2.5 rounded-lg bg-slate-100 px-3 dark:bg-black/25"
        style={{ height: h }}
    >
        <Bone h={8} className="w-3/5" />
        <Bone h={8} className="w-2/5" />
        {h > 70 && <Bone h={8} className="w-1/2" />}
    </div>
);

/* ---------------------------------------------------------------------------------------------- */

function HashSkeleton({ hmac }: { hmac: boolean }) {
    return (
        <div className={SPLIT}>
            <Editor
                titleW={62}
                lines={[46]}
                top={
                    hmac && (
                        <div className={cn('shrink-0 border-b px-3 py-2', LINE)}>
                            <Field eye className="sm:basis-full" />
                        </div>
                    )
                }
            />
            <PanelShell titleW={hmac ? 96 : 52}>
                <EmptyState />
            </PanelShell>
        </div>
    );
}

function CertificateSkeleton() {
    return (
        <div className={SPLIT}>
            <Editor titleW={103} lines={[38, 44, 36]} />
            <PanelShell titleW={72}>
                <EmptyState lines={3} />
            </PanelShell>
        </div>
    );
}

function PasswordHashSkeleton({ verify }: { verify: boolean }) {
    return (
        <div className={SPLIT}>
            <PanelShell titleW={verify ? 132 : 163}>
                <div className="grid content-start gap-4 p-4">
                    <FormField labelW={64} show />
                    {verify ? (
                        <FormField labelW={92} h={78} />
                    ) : (
                        <>
                            <FormField labelW={68} select />
                            <TextLine w={231} />
                            <FormField labelW={80} select />
                        </>
                    )}
                    <Btn w={verify ? 137 : 132} h={36} icon={false} />
                </div>
            </PanelShell>
            <PanelShell titleW={verify ? 78 : 103}>
                <EmptyState />
            </PanelShell>
        </div>
    );
}

function ApiSkeleton() {
    return (
        <div className={SPLIT}>
            <PanelShell titleW={60} actions={<Btn w={74} />}>
                <div className="grid content-start gap-5 p-4">
                    <div className="flex items-center gap-2">
                        <span className="sk h-6 w-[45px] rounded-md" />
                        <Bone w={218} h={10} />
                    </div>
                    <div className="grid gap-2.5">
                        <Bone h={9} className="w-full" />
                        <Bone h={9} className="w-1/3" />
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                        {[90, 96].map((w) => (
                            <div key={w} className={cn('grid gap-3 rounded-lg border p-3', LINE)}>
                                <Bone w={w} h={10} />
                                <Bone w={140} h={8} />
                            </div>
                        ))}
                    </div>
                    <div className="grid gap-2">
                        <div className="flex items-center gap-2">
                            <Bone w={112} h={10} />
                            <span
                                className={cn(
                                    'ml-auto flex h-8 w-[129px] items-center gap-2 rounded-lg border px-1',
                                    LINE,
                                )}
                            >
                                <span className="sk h-6 w-11 rounded-md" />
                                <Bone h={8} className="flex-1" />
                            </span>
                            <span className={cn('size-8 rounded-lg border', LINE)} />
                        </div>
                        <CodeBlock h={83} />
                    </div>
                    <div className="grid gap-2">
                        <Bone w={120} h={10} />
                        <CodeBlock h={62} />
                    </div>
                </div>
            </PanelShell>
            <PanelShell titleW={35}>
                <div className="grid content-start justify-items-start gap-4 p-4">
                    <div className="w-full">
                        <FormField labelW={110} show />
                    </div>
                    <TextLine w={361} />
                    <Btn w={117} h={36} icon={false} />
                </div>
            </PanelShell>
        </div>
    );
}

function GeneratorSkeleton({ phrase, phraseOnly }: { phrase: boolean; phraseOnly: boolean }) {
    return (
        <CardShell>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        <Btn w={74} />
                        <SplitBtn />
                        <Divider />
                        <Btn w={93} />
                    </>
                }
            >
                {phrase ? (
                    <>
                        <Range labelW={36} />
                        <Select label={58} w={106} />
                        {phraseOnly && <Select label={28} w={102} />}
                        <Check w={98} />
                    </>
                ) : (
                    <>
                        <Select label={28} w={154} />
                        <Range labelW={42} />
                        <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            {[62, 62, 52, 49].map((w, i) => (
                                <Check key={i} w={w} />
                            ))}
                        </span>
                        <Check w={83} />
                    </>
                )}
            </Bar>
            <div className="ws-scroll min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto dark:divide-white/10">
                {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className="flex items-center gap-4 px-4 py-4">
                        <div className="min-w-0 flex-1">
                            {/* The value's 28px line, then the strength pill and entropy */}
                            <span className="flex h-7 items-center">
                                <Bone h={16} w={phrase ? 290 + (i % 3) * 30 : 176} />
                            </span>
                            <span className="mt-1 flex h-5 items-center gap-2">
                                <span className="sk h-5 w-[46px] rounded-full" />
                                <Bone w={104} h={8} />
                            </span>
                        </div>
                        <Btn w={74} />
                    </div>
                ))}
            </div>
        </CardShell>
    );
}

function StrengthSkeleton() {
    return (
        <CardShell>
            <Bar>
                <Field eye className="sm:max-w-xl" />
            </Bar>
            <EmptyState card />
        </CardShell>
    );
}

function RsaSkeleton() {
    return (
        <CardShell>
            <Bar className="gap-x-4" actions={<Btn w={141} />}>
                <Select label={48} w={94} />
                <Select label={40} w={70} />
            </Bar>
            <EmptyState />
        </CardShell>
    );
}

function ListSkeleton({ words }: { words: boolean }) {
    return (
        <CardShell>
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <Bone w={92} h={8} className="mr-1" />
                        <Btn w={97} />
                        <Divider />
                        <Select label={52} w={68} />
                        <Btn w={102} />
                    </>
                }
            >
                <Field className="sm:max-w-md" />
                <Select label={40} w={103} />
                {words && <Select label={64} w={98} />}
            </Bar>
            <div className="ws-scroll min-h-0 flex-1 overflow-y-auto">
                <div className="grid grid-cols-2 gap-3 p-4 min-[480px]:grid-cols-3 min-[760px]:grid-cols-4 min-[1000px]:grid-cols-5 min-[1280px]:grid-cols-6">
                    {Array.from({ length: 48 }, (_, i) => (
                        <span
                            key={i}
                            aria-hidden
                            className={cn(
                                'flex h-[52px] items-start gap-2 rounded-lg border px-3 pt-2.5',
                                LINE,
                            )}
                        >
                            <span className="grid flex-1 gap-2">
                                <Bone h={10} className={i % 3 ? 'w-1/2' : 'w-2/3'} />
                                <Bone h={7} className="w-4/5" />
                            </span>
                            {!words && <Bone w={22} h={7} />}
                        </span>
                    ))}
                </div>
            </div>
        </CardShell>
    );
}

/** The loading outline for a security page: its own layout, at its own sizes. */
export function PageSkeleton({ task, label }: { task: TaskId; label: string }) {
    let page: ReactNode;
    switch (task) {
        case 'hash-generate':
        case 'hash-hmac':
            page = <HashSkeleton hmac={task === 'hash-hmac'} />;
            break;
        case 'cert-decode':
            page = <CertificateSkeleton />;
            break;
        case 'password-hash':
        case 'password-verify':
            page = <PasswordHashSkeleton verify={task === 'password-verify'} />;
            break;
        case 'password-api':
            page = <ApiSkeleton />;
            break;
        case 'password-generate':
        case 'passphrase-generate':
            page = (
                <GeneratorSkeleton
                    phrase={task === 'passphrase-generate'}
                    phraseOnly={task === 'passphrase-generate'}
                />
            );
            break;
        case 'password-strength':
            page = <StrengthSkeleton />;
            break;
        case 'password-samples':
        case 'passphrase-samples':
            page = <ListSkeleton words={task === 'passphrase-samples'} />;
            break;
        case 'rsa-generate':
            page = <RsaSkeleton />;
            break;
        default:
            page = <EmptyState />;
    }
    return (
        <div role="status" className="sec-skeleton h-full">
            <span className="sr-only">Loading {label}…</span>
            <div aria-hidden className="h-full">
                {page}
            </div>
        </div>
    );
}

/** How wide a chip label renders (12px, medium; semibold when active) in the page's own font. */
let ruler: CanvasRenderingContext2D | null = null;
function labelWidth(text: string, bold: boolean) {
    if (typeof document !== 'undefined') {
        ruler ??= document.createElement('canvas').getContext('2d');
        if (ruler) {
            ruler.font = `${bold ? 600 : 500} 12px ${getComputedStyle(document.body).fontFamily}`;
            return ruler.measureText(text).width;
        }
    }
    return Math.ceil(text.length * 6.4);
}

/**
 * The task bar in outline: one chip per task (the current one tinted, as in the real bar), "More"
 * when some tasks live in its menu, and Save · Share at the right when the page has them.
 */
export function ToolbarSkeleton({ task, library }: { task: TaskId; library: boolean }) {
    const tool = toolOf(task);
    const single = isSingleTask(tool.id);
    if (single && !library) return null;
    const chips = tool.quick.includes(task) ? tool.quick : [...tool.quick, task];
    const more = toolOrder(tool.id).some((id) => !tool.quick.includes(id));
    return (
        <div
            aria-hidden
            className={cn('sticky top-14 z-30 border-b bg-white dark:bg-zinc-900', LINE)}
        >
            <div className="flex h-12 items-center gap-2 px-3 sm:gap-3 sm:px-4">
                {!single && (
                    <div className="flex min-w-0 items-center gap-1 overflow-hidden">
                        {chips.map((id) => {
                            const active = id === task;
                            return (
                                <span
                                    key={id}
                                    className={cn(
                                        'flex h-8 shrink-0 items-center gap-1.5 rounded-lg px-2.5',
                                        active &&
                                            'bg-brand-50 ring-1 ring-brand-200 ring-inset dark:bg-brand-500/10 dark:ring-brand-500/30',
                                    )}
                                >
                                    <Bone w={14} h={14} className="rounded" />
                                    <Bone w={labelWidth(TASKS[id].label, active)} h={8} />
                                </span>
                            );
                        })}
                        {more && (
                            <span className="flex h-8 w-[66px] shrink-0 items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 dark:border-white/15">
                                <Bone h={8} className="flex-1" />
                                <Bone w={10} h={6} />
                            </span>
                        )}
                    </div>
                )}
                {library && (
                    <span className="ml-auto hidden shrink-0 items-center gap-2 sm:flex">
                        <Btn w={70} />
                        <Btn w={75} />
                    </span>
                )}
            </div>
        </div>
    );
}

/** The page area under the task bar (the same classes as the real one). */
export const MAIN = 'ws-scroll min-h-0 flex-1 overflow-y-auto px-3 py-3 sm:px-4';

/** A security page while its code loads: the task bar and the page, both in outline. */
export function SecuritySkeleton({ task }: { task: TaskId }) {
    return (
        <>
            <ToolbarSkeleton task={task} library={keepsInLibrary(task)} />
            <main id="main" className={MAIN}>
                <PageSkeleton task={task} label={TASKS[task].label} />
            </main>
        </>
    );
}

/* ---------------------------------------------------------------------------------------------- */
/* Work in progress (bcrypt, Argon2, RSA, reading a certificate): the result it will produce, in outline */

/** One result row as ResultValue draws it: label and detail, its buttons, then the value's lines. */
function ValueRow({
    labelW,
    detailW,
    lines,
    buttons,
}: {
    labelW: number;
    detailW?: number;
    lines: number[];
    buttons: ReactNode;
}) {
    return (
        <div className="p-4">
            <div className="flex items-start justify-between gap-2">
                <div>
                    <span className="flex h-5 items-center">
                        <Bone w={labelW} h={10} />
                    </span>
                    {detailW && (
                        <span className="mt-0.5 flex h-4 items-center">
                            <Bone w={detailW} h={8} />
                        </span>
                    )}
                </div>
                <span className="flex items-center gap-2">{buttons}</span>
            </div>
            <div className="mt-2 grid">
                {lines.map((w, i) => (
                    <span key={i} className="flex h-[23px] items-center">
                        <Bone h={9} w={`${w}%`} />
                    </span>
                ))}
            </div>
        </div>
    );
}

/** One key column of the RSA result: name, detail, Copy and Download, then the key's lines. */
function KeyColumn({ labelW }: { labelW: number }) {
    return (
        <div className={cn('flex min-h-64 min-w-0 flex-col border-b lg:border-b-0', LINE)}>
            <div className="flex shrink-0 items-center gap-2 px-4 pt-3 pb-1">
                <Bone w={labelW} h={10} />
                <Bone w={64} h={8} />
                <span className="ml-auto flex items-center gap-2">
                    <Btn w={74} />
                    <Btn w={102} />
                </span>
            </div>
            <div className="grid content-start px-4 pt-1 pb-3">
                {Array.from({ length: 14 }, (_, i) => (
                    <span key={i} className="flex h-[19.5px] items-center">
                        <Bone h={7} className={i === 0 || i === 13 ? 'w-2/5' : 'w-full'} />
                    </span>
                ))}
            </div>
        </div>
    );
}

/** A heading of the certificate report (Identity, Details…) and its rows. */
function ReportGroup({ titleW, rows }: { titleW: number; rows: number[][] }) {
    return (
        <section>
            <div
                className={cn(
                    'flex h-[29px] items-center border-y bg-slate-50 px-4 dark:bg-zinc-800',
                    LINE,
                )}
            >
                <Bone w={titleW} h={8} />
            </div>
            <div className="divide-y divide-slate-200 dark:divide-white/10">
                {rows.map((lines, i) => (
                    <ValueRow
                        key={i}
                        labelW={56 + ((i * 23) % 40)}
                        lines={lines}
                        buttons={<span className={cn('size-8 rounded-lg border', LINE)} />}
                    />
                ))}
            </div>
        </section>
    );
}

export type WorkKind = 'hash' | 'verify' | 'keys' | 'report' | 'response';

/** The result being worked out, in outline, with what is happening for screen readers. */
export function WorkSkeleton({ kind, label }: { kind: WorkKind; label: string }) {
    let shape: ReactNode;
    switch (kind) {
        case 'hash':
            shape = (
                <ValueRow labelW={92} detailW={120} lines={[100, 38]} buttons={<Btn w={74} />} />
            );
            break;
        case 'verify':
            shape = (
                <div className="p-4">
                    <div className={cn('flex items-start gap-3 rounded-xl border p-4', LINE)}>
                        <span className="sk size-6 shrink-0 rounded-full" />
                        <div className="grid gap-2 pt-0.5">
                            <Bone w={150} h={12} />
                            <Bone w={210} h={9} />
                        </div>
                    </div>
                </div>
            );
            break;
        case 'keys':
            shape = (
                <div className="flex min-h-0 flex-1 flex-col">
                    <div className="grid min-h-0 flex-1 lg:grid-cols-2 lg:divide-x lg:divide-slate-200 dark:lg:divide-white/10">
                        <KeyColumn labelW={72} />
                        <KeyColumn labelW={76} />
                    </div>
                    <div
                        className={cn(
                            'flex h-[41px] shrink-0 items-center gap-3 border-t px-4',
                            LINE,
                        )}
                    >
                        <Bone w={150} h={8} />
                        <Bone h={8} className="flex-1" />
                        <span className={cn('size-8 rounded-lg border', LINE)} />
                    </div>
                </div>
            );
            break;
        case 'response':
            // The API's reply: its heading and Copy, then the JSON block
            shape = (
                <div className="grid content-start gap-3 p-4">
                    <div className="flex items-center justify-between">
                        <Bone w={64} h={10} />
                        <Btn w={74} />
                    </div>
                    <CodeBlock h={83} />
                </div>
            );
            break;
        case 'report':
            shape = (
                <>
                    <ReportGroup
                        titleW={52}
                        rows={[
                            [30, 34, 28],
                            [30, 34, 28],
                        ]}
                    />
                    <ReportGroup
                        titleW={46}
                        rows={[
                            [42, 40],
                            [50, 46, 52],
                        ]}
                    />
                </>
            );
            break;
    }
    return (
        <div role="status" className="flex min-h-0 flex-1 flex-col">
            <span className="sr-only">{label}</span>
            <div aria-hidden className="flex min-h-0 flex-1 flex-col">
                {shape}
            </div>
        </div>
    );
}
