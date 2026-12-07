import type { CSSProperties, ReactNode } from 'react';

import { SiteFooter } from '@/components/layout/site-footer';
import { DESIGN_SPECS, designSlug, isDesignTask } from '@/features/design/specs';
import {
    everydaySpec,
    isBarcode,
    isEverydayTask,
    isLiveClock,
    isRandomUtility,
} from '@/features/everyday/specs';
import { utilityFields } from '@/features/everyday/engine';
import {
    documentKind,
    documentSpec,
    hasItemDate,
    hasPrices,
    hasShipping,
    hasTax,
    isDocumentTask,
} from '@/features/business/specs';
import {
    fieldsFor,
    isDeveloperTask,
    isReference,
    isRequestSnippet,
    specFor,
} from '@/features/developer/specs';
import {
    isSocialImage,
    isSocialTask,
    requiresPhoto,
    SOCIAL_PRESETS,
    socialSlug,
    type PresetId,
} from '@/features/social/specs';
import {
    SOCIAL_ARTWORK_FIELDS,
    SOCIAL_CAMPAIGN_FIELDS,
    SOCIAL_WRITING_LAYOUT,
    SOCIAL_FIELDS,
    SOCIAL_FRAME,
    SOCIAL_PREVIEW_META,
    SOCIAL_SETTINGS,
    SOCIAL_STAGE,
    socialFrameSize,
} from '@/features/social/editor-layout';
import { isPrivacyTask, isRandomTask } from '@/features/security/parity-specs';
import { isCsvDataTask, isStatsTask } from '@/features/data-tools/specs';
import { folderTask, imageBatchTask, isLocalFilesTask } from '@/features/files/specs';
import {
    EDIT_PDF,
    defaultsForPdf,
    pdfVisibleFields,
    READ_PDF,
    isPdfWorkflow,
    pdfWorkflowSlug,
} from '@/features/pdf/pdf-workflows';
import {
    isMediaGenerator,
    isMediaTask,
    isRecorder,
    mediaDefaults,
    mediaFields,
    mediaSlug,
} from '@/features/media/media-workflows';
import {
    AUTOMATIC_IMAGE_TASKS,
    imageDefaults,
    imageEffect,
    imageSettingsLayout,
    imageWorkflowSlug,
    isImageWorkflow,
} from '@/features/image/image-workflows';
import {
    isSingleTask,
    keepsInLibrary,
    TASKS,
    type TaskId,
    toolOf,
    toolOrder,
} from '@/features/json/tasks/registry';
import { guideFor } from '@/features/guide/guides';
import { hasLinkToolHero, LinkToolHero } from '@/features/share/components/link-tool-hero';
import { cn } from '@/lib/utils';

import {
    Bar,
    PANEL_FOOTER,
    PANEL_HEADER_ROW,
    PANEL_SETTINGS,
    PaneControls,
    SHARE_PANES,
    SHORTENER_HISTORY,
    SHORTENER_PANES,
    DOCUMENT_EDITOR_HEIGHT,
    EVEN_SPLIT,
    WORKSPACE_DROP_ZONE,
    FILE_WORKSPACE,
    SPLIT,
} from './layout';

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
    phoneW,
}: {
    w: number;
    h?: number;
    icon?: boolean;
    quiet?: boolean;
    /** In an editor header, its width on phones, where workspace.css tightens the padding to 0.4rem a side. */
    phoneW?: number;
}) {
    return (
        <span
            aria-hidden
            className={cn(
                'flex shrink-0 items-center gap-1.5 px-2.5',
                quiet ? 'rounded-md' : cn('rounded-lg border', LINE),
                phoneW && 'w-(--w) max-sm:w-(--pw) max-sm:px-[0.4rem]',
            )}
            // In a header the width comes from --w / --pw, so phones can have their own
            style={
                phoneW
                    ? ({ height: h, '--w': `${w}px`, '--pw': `${phoneW}px` } as CSSProperties)
                    : { width: w, height: h }
            }
        >
            {icon && <Bone w={14} h={14} className="rounded" />}
            <Bone h={8} className="flex-1" />
        </span>
    );
}

function IconBtn({ quiet = false }: { quiet?: boolean } = {}) {
    return (
        <span
            aria-hidden
            className={cn(
                'grid size-8 shrink-0 place-items-center rounded-lg',
                !quiet && ['border', LINE],
            )}
        >
            <Bone w={14} h={14} className="rounded" />
        </span>
    );
}

/** Download with its chevron for more formats. */
function SplitBtn() {
    return (
        <span aria-hidden className={cn('flex h-8 shrink-0 rounded-lg border', LINE)}>
            <span className="grid w-[31px] place-items-center">
                <Bone w={14} h={14} className="rounded" />
            </span>
            <span className={cn('grid w-[25px] place-items-center border-l', LINE)}>
                <Bone w={8} h={6} />
            </span>
        </span>
    );
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px bg-slate-200 dark:bg-white/10" />;

function FileDropSkeleton({
    className = 'm-4',
    hint = true,
}: {
    className?: string;
    hint?: boolean;
}) {
    return (
        <div
            aria-hidden="true"
            className={cn(
                'flex shrink-0 flex-col items-center gap-2 rounded-xl border-2 border-dashed py-5',
                LINE,
                className,
            )}
        >
            <div className="grid h-20 place-items-center">
                <Bone w={72} h={56} className="rounded-lg" />
            </div>
            <div className="grid h-5 max-w-full place-items-center">
                <Bone w={148} h={10} />
            </div>
            {hint && (
                <div className="grid h-4 max-w-full place-items-center">
                    <Bone w={104} h={8} />
                </div>
            )}
        </div>
    );
}

/** A labelled dropdown as in the bars: the label, then the outlined box with its text and chevron. */
function Select({ label, w }: { label?: number; w: number }) {
    return (
        <span aria-hidden className="flex shrink-0 items-center gap-2">
            {label && <Bone w={label} h={8} />}
            <span
                className={cn('flex h-8 items-center gap-2 rounded-lg border px-3', LINE)}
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

/** A number box of a bar (Port…): its label, then the 80px box. */
function Num({ label, w = 80 }: { label: number; w?: number }) {
    return (
        <span aria-hidden className="flex shrink-0 items-center gap-2">
            <Bone w={label} h={8} />
            <span className={cn('h-8 rounded-lg border', LINE)} style={{ width: w }} />
        </span>
    );
}

/** A slider: its label, the track and the number. */
function Range({
    labelW,
    valueW = 16,
    track = 'w-36',
}: {
    labelW: number;
    /** The number after the track. */
    valueW?: number;
    track?: string;
}) {
    return (
        <span aria-hidden className="flex h-4 shrink-0 items-center gap-2">
            <Bone w={labelW} h={8} />
            <span className={cn('relative flex items-center', track)}>
                <Bone h={4} className="w-full" />
                <span className="sk absolute left-2 size-3.5 rounded-full" />
            </span>
            <Bone w={valueW} h={8} />
        </span>
    );
}

/** The tinted search / password box of a bar: icon, placeholder, and the eye for passwords. */
function Field({
    className,
    eye = false,
    tall = false,
}: {
    className?: string;
    eye?: boolean;
    /** A two-line text area (TextBox multiline): 54px, icon and text on the first line. */
    tall?: boolean;
}) {
    return (
        <span
            aria-hidden
            className={cn(
                'flex h-8 min-w-0 flex-1 basis-full items-center gap-2 rounded-lg border bg-slate-50 px-2.5 sm:basis-auto dark:bg-white/5',
                tall && 'h-[54px] items-start pt-2',
                LINE,
                className,
            )}
        >
            <Bone w={16} h={16} className="rounded" />
            <Bone h={8} className={cn('w-2/5', tall && 'mt-1')} />
            {eye && <Bone w={16} h={12} className="ml-auto rounded" />}
        </span>
    );
}

/** A card that fills the page, starting with a Bar. */
function CardShell({ children }: { children: ReactNode }) {
    return <div className={cn(SHELL, 'h-full min-h-[360px]')}>{children}</div>;
}

function CenteredFileDropSkeleton({ compact = false }: { compact?: boolean } = {}) {
    return (
        <div className={compact ? 'flex' : 'flex min-h-64 flex-1 items-center'}>
            <FileDropSkeleton className={WORKSPACE_DROP_ZONE} />
        </div>
    );
}

/** A titled panel: the 44px header (title, then actions at the right) over its body. */
function PanelShell({
    titleW,
    actions,
    settings,
    footer,
    flush,
    children,
}: {
    titleW: number;
    actions?: ReactNode;
    settings?: ReactNode;
    footer?: ReactNode;
    flush?: boolean;
    children: ReactNode;
}) {
    return (
        <div className={SHELL} data-workspace-panel>
            <div className={cn('shrink-0 border-b', LINE)}>
                <div className={PANEL_HEADER_ROW}>
                    <TextLine w={titleW} />
                    {actions && <PaneControls>{actions}</PaneControls>}
                </div>
                {settings && <div className={PANEL_SETTINGS}>{settings}</div>}
            </div>
            <div
                className={cn(
                    'flex min-h-0 flex-1 flex-col',
                    !flush && 'panel-scroll overflow-y-auto',
                )}
            >
                {children}
            </div>
            {footer && <div className={PANEL_FOOTER}>{footer}</div>}
        </div>
    );
}

/**
 * The "will appear here" state, element for element: the 104px picture (EmptyArt), the title on its 24px line
 * (16px below), then the text lines (20px each, 4px below), centred in a box of max-w-sm. In a card
 * it sits in the same scrolling area as the real one, so the centre (and its scrollbar room) match.
 */
function EmptyState({
    lines = 2,
    phoneLines = lines,
    card = false,
}: {
    lines?: number;
    /** Lines on phones, where the text wraps more. */
    phoneLines?: number;
    card?: boolean;
}) {
    const count = Math.max(lines, phoneLines);
    const state = (
        <div className="grid min-h-0 flex-1 place-items-center p-8">
            <div className="flex w-full max-w-sm flex-col items-center">
                <span className="flex h-[104px] w-[180px] items-center justify-center">
                    <span className="sk h-20 w-[78px] rounded-xl" />
                </span>
                <span className="mt-4 flex h-6 w-full items-center justify-center">
                    <Bone w={240} h={14} />
                </span>
                <span className="mt-1 grid w-full">
                    {Array.from({ length: count }, (_, i) => (
                        <span
                            key={i}
                            className={cn(
                                'flex h-5 items-center justify-center',
                                i >= lines && 'sm:hidden',
                                i >= phoneLines && 'max-sm:hidden',
                            )}
                        >
                            <Bone
                                h={9}
                                className={cn(
                                    i === 0 ? 'w-full' : 'w-11/12',
                                    i > 0 && i === lines - 1 && 'sm:w-1/2',
                                    i > 0 && i === phoneLines - 1 && 'max-sm:w-1/2',
                                )}
                            />
                        </span>
                    ))}
                </span>
            </div>
        </div>
    );
    return card ? (
        <div className="ws-scroll flex min-h-0 flex-1 flex-col overflow-y-auto">{state}</div>
    ) : (
        state
    );
}

/** The input editor: title and quiet buttons, a gutter beside the placeholder, then the size and Wrap line. */
/** An editor's header row; on phones workspace.css tightens the real one to 0.75rem / 0.25rem. */
const EDITOR_HEAD =
    'flex h-11 shrink-0 items-center gap-2 border-b pr-2 pl-4 max-sm:pr-1 max-sm:pl-3';

function Editor({
    titleW,
    lines,
    settings,
    importFile,
    action,
    header,
    meta,
    footer,
    clearOnly,
    fill,
    className,
}: {
    titleW: number;
    lines: number[];
    settings?: ReactNode;
    importFile?: boolean;
    /** The pane's main button after Clear (Send…). */
    action?: ReactNode;
    /** The whole header row, when the pane's header is its own (Share's title field…). */
    header?: ReactNode;
    /** The footer's word / character count, before Wrap lines. */
    meta?: number;
    /** Controls under the editor (a key field…), as TextPane's footer. */
    footer?: ReactNode;
    /** TextPane's own header: only Clear (no Import), then the action. */
    clearOnly?: boolean;
    /** Share the height with the panes beside it (stacked TextPanes). */
    fill?: boolean;
    className?: string;
}) {
    const compact = !!(settings || importFile);
    const buttons = (
        <span className="ml-auto flex shrink-0 items-center gap-2">
            {importFile && <IconBtn quiet />}
            {!clearOnly && <Btn w={58} quiet icon={false} phoneW={51} />}
            <IconBtn quiet />
            {action && (clearOnly ? <span className="mr-2 flex">{action}</span> : action)}
        </span>
    );
    return (
        <div className={cn(SHELL, fill && 'flex-1', className)}>
            {header ?? (
                <div
                    className={cn(
                        EDITOR_HEAD,
                        LINE,
                        compact && 'h-auto min-h-11 flex-wrap py-[5px]',
                    )}
                >
                    <TextLine w={titleW} />
                    {compact ? (
                        <PaneControls>
                            {settings}
                            {buttons}
                        </PaneControls>
                    ) : (
                        buttons
                    )}
                </div>
            )}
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
                {meta && <Bone w={meta} h={8} className="ml-auto max-sm:hidden" />}
                <span
                    className={cn('flex items-center gap-2', meta ? 'max-sm:ml-auto' : 'ml-auto')}
                >
                    <span className={cn('size-3.5 rounded-[4px] border', LINE)} />
                    <Bone w={56} h={8} />
                </span>
            </div>
            {footer && <div className={cn('shrink-0 border-t', LINE)}>{footer}</div>}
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
                settings={
                    hmac && (
                        <div className="min-w-36 flex-1">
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

/** A row of tabs (Segmented, options look): the outlined host, the active pill, then the labels. */
function TabsSkeleton({ widths }: { widths: number[] }) {
    return (
        <span
            className={cn(
                'flex h-8 shrink-0 items-center rounded-lg border bg-slate-50 p-0.5 dark:bg-white/5',
                LINE,
            )}
        >
            {widths.map((w, i) => (
                <span
                    key={i}
                    className={cn(
                        'flex h-[26px] items-center justify-center rounded-md px-2',
                        i === 0 && 'bg-white shadow-xs dark:bg-zinc-700',
                    )}
                    style={{ width: w }}
                >
                    <Bone h={8} className="w-full" />
                </span>
            ))}
        </span>
    );
}

/** The strip under a card's header: tabs on the left, the tab's controls on the right. */
function TabBarSkeleton({ widths, right }: { widths: number[]; right?: ReactNode }) {
    return (
        <div
            className={cn(
                'flex min-h-11 shrink-0 flex-wrap items-center gap-2 border-b bg-slate-50/60 px-4 py-1.5 dark:bg-white/[0.02]',
                LINE,
            )}
        >
            <TabsSkeleton widths={widths} />
            {right && <span className="ml-auto flex items-center gap-2">{right}</span>}
        </div>
    );
}

/** A tool's API tab: Request (task, key, example, tabs) | Response. */
function JsonApiSkeleton({ selectW = 90 }: { selectW?: number }) {
    return (
        <div className={cn(SPLIT, '@max-[70rem]/workspace:h-auto')}>
            <PanelShell
                titleW={60}
                actions={
                    <>
                        <Select label={27} w={selectW} />
                        <Btn w={74} />
                    </>
                }
            >
                <div className={cn('grid shrink-0 gap-3 border-b p-4', LINE)}>
                    <div
                        className={cn(
                            'flex h-10 items-center gap-2.5 rounded-lg border bg-slate-50 pr-3 pl-1.5 dark:bg-white/[0.03]',
                            LINE,
                        )}
                    >
                        <span className="sk h-[22px] w-[42px] rounded-md" />
                        <Bone h={9} className="w-1/2" />
                    </div>
                    <div className="grid gap-2">
                        <div className="flex items-center gap-2">
                            <Field eye className="basis-0 sm:max-w-none" />
                            <Btn w={69} />
                        </div>
                        {/* One line of note and links; on phones the note wraps to two */}
                        <span className="flex flex-wrap gap-x-3 gap-y-0.5 *:flex *:h-4 *:items-center">
                            <span className="w-full max-w-[300px]">
                                <Bone h={8} className="w-full" />
                            </span>
                            <span className="sm:hidden">
                                <Bone w={120} h={8} />
                            </span>
                            <span>
                                <Bone w={90} h={8} />
                            </span>
                            <span>
                                <Bone w={88} h={8} />
                            </span>
                        </span>
                    </div>
                </div>
                <div className={cn('shrink-0 border-b', LINE)}>
                    <div
                        className={cn(
                            'flex min-h-11 flex-wrap items-center gap-2 border-b bg-slate-50/60 px-4 py-1.5 dark:bg-white/[0.02]',
                            LINE,
                        )}
                    >
                        <Select label={98} w={70} />
                        <span className="ml-auto flex items-center gap-2">
                            <Bone w={192} h={8} className="max-sm:hidden" />
                            <IconBtn />
                            <span className={cn('size-8 rounded-lg border', LINE)} />
                        </span>
                    </div>
                    <div className="flex h-[130px] sm:h-[120px]">
                        <div className={cn('w-11 shrink-0 border-r', LINE)} />
                        <div className="grid flex-1 content-start gap-4 px-3 pt-4">
                            {[62, 50, 46, 84].map((w) => (
                                <Bone key={w} h={8} w={`${w}%`} />
                            ))}
                        </div>
                    </div>
                </div>
                <TabBarSkeleton
                    widths={[46, 82, 62]}
                    right={
                        <>
                            {/* Phones: "● JSON" and an icon-only Reset */}
                            <Bone w={76} h={8} className="max-sm:hidden" />
                            <Bone w={40} h={8} className="sm:hidden" />
                            <span className="max-sm:hidden">
                                <Btn w={72} quiet />
                            </span>
                            <span className="flex size-8 items-center justify-center sm:hidden">
                                <Bone w={14} h={14} className="rounded" />
                            </span>
                            <IconBtn />
                            <IconBtn />
                        </>
                    }
                />
                <div className="grid min-h-72 flex-1 content-start gap-4 px-4 pt-4 xl:min-h-0">
                    {[8, 22, 30, 26, 14, 8].map((w, i) => (
                        <Bone key={i} h={8} w={`${w}%`} />
                    ))}
                </div>
            </PanelShell>
            <PanelShell
                titleW={64}
                settings={<TabsSkeleton widths={[73, 55, 40, 62]} />}
                actions={
                    <>
                        <IconBtn />
                        <SplitBtn />
                    </>
                }
            >
                <EmptyState lines={1} />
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
                        <IconBtn />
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

function SshSkeleton() {
    return (
        <CardShell>
            <Bar className="gap-x-4" actions={<Btn w={141} />}>
                <Select label={28} w={193} />
                <span className="flex items-center gap-2">
                    <Bone w={55} h={8} />
                    <span className={cn('h-8 w-40 rounded-lg border', LINE)} />
                </span>
                <Select label={62} w={105} />
            </Bar>
            <EmptyState lines={3} />
        </CardShell>
    );
}

/** The CSP builder: the policy box, then a row per directive (name, chips, add box); checks on the right. */
const CSP_ROWS: [name: number, about: number, chips: number[]][] = [
    [62, 150, [75, 75]],
    [56, 34, [75, 75]],
    [52, 140, [75, 75]],
    [44, 40, [75, 68, 75]],
    [50, 30, [75, 68, 75]],
    [70, 190, [75, 75]],
    [56, 70, [75, 68, 75]],
    [62, 110, [75, 75]],
];
function CspSkeleton() {
    return (
        <div className={SPLIT}>
            <PanelShell titleW={62}>
                <div className={cn('grid gap-1 border-b px-4 py-3', LINE)}>
                    <span className="flex h-4 items-center">
                        <Bone w={190} h={8} />
                    </span>
                    <span className={cn('h-[76px] rounded-lg border', LINE)} />
                </div>
                {CSP_ROWS.map(([name, about, chips], i) => (
                    <div
                        key={i}
                        className="grid gap-1.5 border-b border-slate-100 px-4 py-2.5 dark:border-white/5"
                    >
                        <span className="flex flex-wrap gap-x-2">
                            <span className="flex h-4 items-center">
                                <Bone w={name} h={8} />
                            </span>
                            {/* long descriptions wrap to a second line on phones */}
                            <span
                                className={cn(
                                    'flex h-4 items-center',
                                    about >= 150 && 'max-sm:basis-full',
                                )}
                            >
                                <Bone w={about} h={8} />
                            </span>
                        </span>
                        {/* on phones the add box drops under the chips */}
                        <span className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                            <span className="flex gap-1.5">
                                {chips.map((w, j) => (
                                    <span
                                        key={j}
                                        className={cn('h-7 rounded-md border border-dashed', LINE)}
                                        style={{ width: w }}
                                    />
                                ))}
                            </span>
                            <span className={cn('h-7 w-36 rounded-md border', LINE)} />
                        </span>
                    </div>
                ))}
            </PanelShell>
            <PanelShell titleW={40}>
                <EmptyState lines={4} />
            </PanelShell>
        </div>
    );
}

/** .gitignore: the search box, then each group's ticks (16 languages, 10 frameworks…); the file on the right. */
const GITIGNORE_GROUPS: [legend: number, count: number][] = [
    [62, 16],
    [74, 10],
    [36, 7],
    [112, 3],
    [46, 6],
];
function GitignoreSkeleton() {
    return (
        <div className={SPLIT}>
            <PanelShell
                titleW={68}
                settings={
                    <>
                        <Field className="min-w-36 basis-auto" />
                    </>
                }
            >
                <div className="ws-scroll min-h-0 flex-1 overflow-y-auto">
                    {GITIGNORE_GROUPS.map(([legend, count], i) => (
                        <div key={i} className="px-4 pt-3 pb-2">
                            <span className="flex h-7 items-end pb-1">
                                <Bone w={legend} h={8} />
                            </span>
                            <span className="grid grid-cols-2 gap-1.5 pt-2 sm:grid-cols-3">
                                {Array.from({ length: count }, (_, j) => (
                                    <span key={j} className={cn('h-8 rounded-lg border', LINE)} />
                                ))}
                            </span>
                        </div>
                    ))}
                </div>
            </PanelShell>
            <PanelShell titleW={60}>
                <EmptyState card lines={3} phoneLines={4} />
            </PanelShell>
        </div>
    );
}

/** License: year and holder, a row per license (name, tags, when to pick it); the text on the right. */
const LICENSE_ROWS: [name: number, tags: number[], pick: number][] = [
    [25, [70], 280],
    [76, [70, 77], 300],
    [74, [62, 77], 380],
    [170, [62, 77], 390],
    [84, [70], 200],
    [84, [70], 340],
    [24, [70], 220],
    [90, [86], 230],
];
const MIT_LINES = [
    80, 0, 200, 0, 470, 470, 470, 440, 400, 0, 470, 230, 0, 470, 450, 470, 450, 470, 470, 80,
];
function LicenseSkeleton() {
    return (
        <div className={SPLIT}>
            <PanelShell
                titleW={50}
                settings={
                    <>
                        <Field className="min-w-28 basis-auto sm:max-w-36" />
                        <Field className="min-w-36 basis-auto" />
                    </>
                }
            >
                {LICENSE_ROWS.map(([name, tags, pick], i) => (
                    <div
                        key={i}
                        className="flex items-start gap-3 border-b border-slate-100 px-4 py-2.5 dark:border-white/5"
                    >
                        <span className={cn('mt-1 size-3.5 shrink-0 rounded-full border', LINE)} />
                        <span className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-0.5">
                            <span className="flex flex-wrap items-center gap-1.5">
                                <span className="flex h-5 items-center">
                                    <Bone w={name} h={10} />
                                </span>
                                {tags.map((w, j) => (
                                    <span
                                        key={j}
                                        className={cn('h-5 rounded-full border', LINE)}
                                        style={{ width: w }}
                                    />
                                ))}
                            </span>
                            <span className="flex h-4 items-center">
                                <Bone w={pick} h={8} className="max-w-full" />
                            </span>
                            {/* Long ones wrap to a second line on phones */}
                            {pick >= 250 && (
                                <span className="-mt-0.5 flex h-4 items-center sm:hidden">
                                    <Bone w={pick - 220} h={8} />
                                </span>
                            )}
                        </span>
                    </div>
                ))}
            </PanelShell>
            <PanelShell
                titleW={56}
                actions={
                    <>
                        <IconBtn />
                        <SplitBtn />
                    </>
                }
            >
                <div className={cn('border-b px-4 py-2', LINE)}>
                    <span className="flex h-4 items-center">
                        <Bone w={250} h={8} />
                    </span>
                </div>
                <div className="grid px-1 py-3">
                    {MIT_LINES.map((w, i) => (
                        <span key={i} className="flex h-6 items-center px-3">
                            {w > 0 && <Bone w={w} h={8} className="max-w-full" />}
                        </span>
                    ))}
                </div>
            </PanelShell>
        </div>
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
                        <SplitBtn />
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

/* ---------------------------------------------------------------------------------------------- */
/* Generators, converters and references                                                          */

/** A text box for a bar (tinted, icon, placeholder), at the width the page gives it. */
const BarField = ({ className }: { className?: string }) => <Field className={className} />;

/** Rows of a converter or generator: name and note on the left, the value, its Copy. */
function ValueRowsSkeleton({ rows = 6, wide = false }: { rows?: number; wide?: boolean }) {
    return (
        <div className="ws-scroll min-h-0 flex-1 divide-y divide-slate-200 overflow-y-auto dark:divide-white/10">
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="flex items-center gap-4 px-4 py-3">
                    <span className="grid w-36 shrink-0 gap-1.5 sm:w-44">
                        <Bone w={64 + (i % 3) * 12} h={10} />
                        <Bone w={88} h={7} />
                    </span>
                    <Bone
                        h={10}
                        className={cn('min-w-0 shrink', wide ? 'w-3/4' : i % 2 ? 'w-2/5' : 'w-1/2')}
                    />
                    <span className={cn('ml-auto size-8 shrink-0 rounded-lg border', LINE)} />
                </div>
            ))}
        </div>
    );
}

/** A sticky group band: name and count. */
const BandSkeleton = () => (
    <div
        className={cn(
            'flex h-10 items-center gap-3 border-b bg-slate-50 px-4 dark:bg-zinc-800/60',
            LINE,
        )}
    >
        <Bone w={72} h={8} />
        <Bone w={16} h={7} />
    </div>
);

/** A grouped reference: search, category and count in the bar; a band, then cards or rows. */
function GroupedSkeleton({
    cards = false,
    chips = false,
    table = false,
}: {
    cards?: boolean;
    chips?: boolean;
    /** Column header and dense rows (the user agent samples). */
    table?: boolean;
}) {
    return (
        <CardShell>
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <Bone w={88} h={8} className="mr-1" />
                        <SplitBtn />
                    </>
                }
            >
                <BarField className="sm:max-w-md" />
                <Select label={52} w={112} />
            </Bar>
            <div className="min-h-0 flex-1 overflow-hidden">
                <BandSkeleton />
                {table ? (
                    <>
                        <div className="hidden h-[29px] grid-cols-[minmax(0,9rem)_minmax(0,10rem)_5.5rem_minmax(0,1fr)] items-center gap-x-4 px-4 lg:grid">
                            {[56, 52, 48, 72].map((w, i) => (
                                <Bone key={i} w={w} h={7} />
                            ))}
                        </div>
                        <NRows n={16} cols={[90, 110, 62, 0]} />
                    </>
                ) : chips ? (
                    <div className="flex flex-wrap gap-2 p-4">
                        {Array.from({ length: 28 }, (_, i) => (
                            <span
                                key={i}
                                className={cn('h-8 rounded-lg border', LINE)}
                                style={{ width: 64 + ((i * 37) % 90) }}
                            />
                        ))}
                    </div>
                ) : cards ? (
                    <div className="grid grid-cols-1 gap-3 p-4 md:grid-cols-2 2xl:grid-cols-3">
                        {Array.from({ length: 6 }, (_, i) => (
                            <div key={i} className={cn('rounded-xl border p-4', LINE)}>
                                <div className="flex items-start gap-3">
                                    <Bone w={44} h={22} className="rounded" />
                                    <Bone w={110 + (i % 3) * 24} h={10} className="mt-1.5" />
                                    <span
                                        className={cn(
                                            'ml-auto size-8 shrink-0 rounded-lg border',
                                            LINE,
                                        )}
                                    />
                                </div>
                                <Bone h={8} className="mt-3 w-full" />
                                <Bone h={8} className="mt-2 w-2/3" />
                                <Bone w={160} h={7} className="mt-4" />
                            </div>
                        ))}
                    </div>
                ) : (
                    // Two columns from xl, like the MIME and content type lists
                    <div className="grid xl:grid-cols-2">
                        {Array.from({ length: 24 }, (_, i) => (
                            <div
                                key={i}
                                className={cn(
                                    'flex items-center gap-4 border-b px-4 py-2.5 xl:odd:border-r',
                                    LINE,
                                )}
                            >
                                <span className="grid flex-1 gap-1.5">
                                    <Bone h={10} className={i % 3 ? 'w-1/4' : 'w-1/3'} />
                                    <Bone h={7} className={i % 2 ? 'w-1/3' : 'w-2/5'} />
                                </span>
                                <Bone w={40} h={16} className="rounded-md" />
                                <span className={cn('size-8 shrink-0 rounded-lg border', LINE)} />
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </CardShell>
    );
}

/** ASCII: the 16-wide chart of character tiles, and the picked character's panel. */
function AsciiSkeleton() {
    return (
        <CardShell>
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <Bone w={80} h={8} className="mr-1" />
                        <SplitBtn />
                    </>
                }
            >
                <BarField className="sm:max-w-md" />
                <Select label={52} w={112} />
            </Bar>
            <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
                <div className="min-h-0 flex-1 overflow-hidden p-4">
                    <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-16">
                        {Array.from({ length: 128 }, (_, i) => (
                            <span key={i} className={cn('h-14 rounded-lg border', LINE)} />
                        ))}
                    </div>
                </div>
                <div
                    className={cn(
                        'shrink-0 border-t lg:w-80 lg:border-t-0 lg:border-l xl:w-96',
                        LINE,
                    )}
                >
                    <div className="flex items-center gap-4 p-4">
                        <span className="sk size-16 shrink-0 rounded-xl" />
                        <span className="grid gap-1.5">
                            <Bone w={120} h={10} />
                            <Bone w={70} h={7} />
                        </span>
                    </div>
                    <div className={cn('border-t', LINE)}>
                        {Array.from({ length: 8 }, (_, i) => (
                            <div
                                key={i}
                                className={cn('flex items-center gap-4 border-b px-4 py-3', LINE)}
                            >
                                <span className="w-24 shrink-0">
                                    <Bone w={56} h={9} />
                                </span>
                                <Bone w={70 + (i % 3) * 20} h={9} />
                                <span
                                    className={cn(
                                        'ml-auto size-8 shrink-0 rounded-lg border',
                                        LINE,
                                    )}
                                />
                            </div>
                        ))}
                    </div>
                </div>
            </div>
        </CardShell>
    );
}

/** CSS units: the actual-size bar, then a band and unit tiles. */
function CssUnitsBody() {
    return (
        <div className="min-h-0 flex-1 overflow-hidden">
            <div className={cn('border-b px-4 py-4', LINE)}>
                <Bone w={140} h={8} />
                <span className="sk mt-2 block h-8 w-24 rounded-md" />
            </div>
            <BandSkeleton />
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
                {Array.from({ length: 5 }, (_, i) => (
                    <div
                        key={i}
                        className={cn('flex items-start gap-3 rounded-xl border px-4 py-3', LINE)}
                    >
                        <span className="grid flex-1 gap-2">
                            <Bone w={80 + (i % 2) * 20} h={18} />
                            <Bone w={70} h={7} />
                        </span>
                        <span className={cn('size-8 shrink-0 rounded-lg border', LINE)} />
                    </div>
                ))}
            </div>
        </div>
    );
}

/** One-card converter: its bar (a value box and the page's controls), then rows or its empty state. */
function ConverterSkeleton({
    fieldWidth,
    controls,
    actions,
    rows,
    body,
    empty = false,
    emptyLines,
}: {
    fieldWidth: string;
    controls?: ReactNode;
    actions?: ReactNode;
    rows?: number;
    /** The page's own result outline, in place of value rows. */
    body?: ReactNode;
    empty?: boolean;
    /** Lines of the empty state's text: [desktop, phone]. */
    emptyLines?: [number, number];
}) {
    return (
        <CardShell>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={actions ?? (empty ? undefined : <SplitBtn />)}
            >
                <BarField className={fieldWidth} />
                {controls}
            </Bar>
            {empty ? (
                <EmptyState card lines={emptyLines?.[0]} phoneLines={emptyLines?.[1]} />
            ) : (
                (body ?? <ValueRowsSkeleton rows={rows} />)
            )}
        </CardShell>
    );
}

function IdsSkeleton({ nano }: { nano: boolean }) {
    return (
        <CardShell>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        <IconBtn />
                        <SplitBtn />
                        <Divider />
                        <Btn w={93} />
                    </>
                }
            >
                {nano ? (
                    <>
                        <Select label={44} w={96} />
                        <Select label={56} w={170} />
                    </>
                ) : (
                    <Select label={46} w={140} />
                )}
                <Select label={64} w={58} />
                <BarField className="sm:max-w-sm" />
            </Bar>
            <ValueRowsSkeleton rows={5} wide />
        </CardShell>
    );
}

function QrSkeleton() {
    return (
        <div className={SPLIT}>
            <Editor titleW={56} lines={[52]} settings={<Select label={74} w={100} />} />
            <PanelShell titleW={56} actions={<SplitBtn />} footer={<Bone w={108} h={8} />}>
                <Bar className="px-4">
                    <Select label={91} w={132} />
                    <Num label={48} w={96} />
                    <Num label={37} w={64} />
                    <Num label={28} w={32} />
                    <Num label={69} w={32} />
                </Bar>
                <EmptyState />
            </PanelShell>
        </div>
    );
}

function CronSkeleton() {
    return (
        <div className={SPLIT}>
            <PanelShell titleW={64}>
                <div
                    className={cn(
                        'flex h-10 items-center border-b bg-slate-50 px-4 dark:bg-zinc-800/60',
                        LINE,
                    )}
                >
                    <Bone w={60} h={8} />
                </div>
                <div className="flex flex-wrap gap-1.5 px-4 py-3">
                    {[88, 112, 118, 118, 90, 104, 96, 120, 84].map((w, i) => (
                        <span key={i} className="sk h-7 rounded-full" style={{ width: w }} />
                    ))}
                </div>
                {[0, 1, 2, 3, 4].map((i) => (
                    <div key={i} className={cn('border-t', LINE)}>
                        <div className="flex h-10 items-center gap-2 bg-slate-50 px-4 dark:bg-zinc-800/60">
                            <Bone w={70} h={8} />
                            <span className="ml-auto flex items-center gap-2">
                                <Bone w={20} h={10} />
                                <Select label={34} w={92} />
                            </span>
                        </div>
                        <div className="px-4 py-3">
                            <Bone w={140} h={9} />
                        </div>
                    </div>
                ))}
            </PanelShell>
            <PanelShell titleW={84} actions={<SplitBtn />}>
                <div className="grid gap-3 p-4">
                    <div className="flex gap-2">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <span
                                key={i}
                                className={cn(
                                    'grid h-[54px] w-16 place-items-center gap-1 rounded-lg border py-2',
                                    LINE,
                                )}
                            >
                                <Bone w={16} h={14} />
                                <Bone w={40} h={7} />
                            </span>
                        ))}
                    </div>
                    <Bone h={10} className="w-2/3" />
                    <BarField className="sm:basis-full" />
                </div>
                <ValueRowsSkeleton rows={6} />
            </PanelShell>
        </div>
    );
}

function ColorPickerSkeleton() {
    return (
        <div className={SPLIT}>
            <PanelShell titleW={40}>
                <div className="grid content-start gap-5 p-4">
                    <span className="sk h-40 rounded-xl" />
                    <div className="flex items-center gap-2">
                        <BarField className="sm:basis-full" />
                        <Btn w={140} />
                    </div>
                    <div className="grid gap-3">
                        {[0, 1, 2, 3, 4, 5, 6].map((i) => (
                            <span
                                key={i}
                                className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-3"
                            >
                                <Bone w={56} h={8} />
                                <Bone h={8} className="w-full" />
                                <Bone w={20} h={8} className="ml-auto" />
                            </span>
                        ))}
                    </div>
                </div>
            </PanelShell>
            <PanelShell titleW={60} actions={<IconBtn />}>
                <ValueRowsSkeleton rows={7} />
            </PanelShell>
        </div>
    );
}

function PaletteSkeleton() {
    return (
        <CardShell>
            <Bar className="gap-x-3" actions={<SplitBtn />}>
                <span className="sk size-9 shrink-0 rounded-lg" />
                <BarField className="sm:max-w-48" />
                <Select label={52} w={120} />
            </Bar>
            <div className="ws-scroll min-h-0 flex-1 overflow-y-auto">
                <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-3 md:grid-cols-5">
                    {Array.from({ length: 10 }, (_, i) => (
                        <span key={i} className="sk h-28 rounded-xl" />
                    ))}
                </div>
            </div>
        </CardShell>
    );
}

function WorldClockSkeleton() {
    return (
        <CardShell>
            <Bar
                actions={
                    <>
                        <Bone w={60} h={8} className="mr-1" />
                        <SplitBtn />
                    </>
                }
            >
                <BarField className="sm:max-w-md" />
            </Bar>
            <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {Array.from({ length: 6 }, (_, i) => (
                    <div key={i} className={cn('rounded-xl border p-4', LINE)}>
                        <div className="flex items-start gap-3">
                            <Bone w={20} h={20} className="rounded" />
                            <span className="grid gap-1.5">
                                <Bone w={90} h={10} />
                                <Bone w={120} h={7} />
                            </span>
                        </div>
                        <Bone w={150} h={26} className="mt-4 rounded-md" />
                        <Bone w={130} h={8} className="mt-3" />
                    </div>
                ))}
            </div>
        </CardShell>
    );
}

/** Time zones: search, region and grouping in the bar; a region band, then country tiles. */
function TimezoneSkeleton() {
    return (
        <CardShell>
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <Bone w={72} h={8} className="mr-1" />
                        <SplitBtn />
                    </>
                }
            >
                <BarField className="sm:max-w-md" />
                <Select label={40} w={104} />
                <Select label={36} w={110} />
            </Bar>
            <div className="min-h-0 flex-1 overflow-hidden">
                <div
                    className={cn(
                        'flex h-10 items-center gap-3 border-b bg-slate-50 px-4 dark:bg-zinc-800/60',
                        LINE,
                    )}
                >
                    <Bone w={52} h={8} />
                    <Bone w={70} h={7} />
                </div>
                <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {Array.from({ length: 8 }, (_, i) => (
                        <div key={i} className={cn('rounded-xl border', LINE)}>
                            <div className="flex items-start gap-3 p-4 pb-3">
                                <span className="sk h-8 w-10 shrink-0 rounded-md" />
                                <span className="grid flex-1 gap-1.5">
                                    <Bone w={90 + (i % 3) * 20} h={10} />
                                    <Bone w={64} h={7} />
                                </span>
                                <Bone w={18} h={18} className="rounded" />
                            </div>
                            <div className="px-4">
                                <Bone w={i % 4 === 3 ? 150 : 76} h={24} className="rounded-md" />
                                <Bone w={170} h={8} className="mt-2.5" />
                            </div>
                            <div
                                className={cn(
                                    'mt-3 flex items-center gap-2 border-t py-1.5 pr-2 pl-4',
                                    LINE,
                                )}
                            >
                                <Bone h={8} className="w-1/2" />
                                <span className="ml-auto size-8 shrink-0" />
                                <span className={cn('size-8 shrink-0 rounded-lg border', LINE)} />
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </CardShell>
    );
}

function ShortenerSkeleton() {
    return (
        <CardShell>
            <div className={SHORTENER_PANES}>
                <div className="flex min-h-0 min-w-0 flex-col">
                    <Bar className="gap-x-3">
                        <Field tall />
                        <div className="flex grow items-center gap-2 sm:mt-[11px] sm:grow-0 sm:self-start">
                            <Select label={55} w={95} />
                            <span className="ml-auto">
                                <Btn w={89} />
                            </span>
                        </div>
                    </Bar>
                    <EmptyState card />
                </div>
                <div className={SHORTENER_HISTORY}>
                    <div
                        className={cn('flex h-11 shrink-0 items-center gap-2 border-b px-4', LINE)}
                    >
                        <Bone w={106} h={10} />
                        <Bone w={8} h={8} />
                    </div>
                    <div className="px-4 py-3">
                        <Bone w={72} h={8} />
                    </div>
                </div>
            </div>
        </CardShell>
    );
}

/** The outline of a generator, converter or reference page, or null for other tasks. */
/** A Section band (kit Section): its 40px title strip. */
const SectionBand = ({ w }: { w: number }) => (
    <div
        className={cn(
            'flex h-10 items-center border-t bg-slate-50 px-4 first:border-t-0 dark:bg-zinc-800/60',
            LINE,
        )}
    >
        <Bone w={w} h={8} />
    </div>
);

function ChmodSkeleton() {
    return (
        <CardShell>
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <IconBtn />
                        <SplitBtn />
                    </>
                }
            >
                <BarField className="sm:max-w-40" />
                <BarField className="sm:max-w-48" />
                <span className="flex flex-wrap gap-1.5">
                    {[38, 38, 38, 38, 38, 38].map((w, i) => (
                        <span
                            key={i}
                            className={cn('h-7 rounded-full border', LINE)}
                            style={{ width: w }}
                        />
                    ))}
                </span>
            </Bar>
            <div className="min-h-0 flex-1 overflow-hidden">
                <SectionBand w={84} />
                <div className="grid grid-cols-2 gap-x-6 gap-y-4 p-4 sm:grid-cols-4">
                    {[3, 3, 3, 3].map((n, c) => (
                        <span key={c} className="grid gap-2">
                            <Bone w={48} h={10} className="mb-2" />
                            {Array.from({ length: n }, (_, i) => (
                                <Check key={i} w={44 + (i % 2) * 12} />
                            ))}
                        </span>
                    ))}
                </div>
                <SectionBand w={52} />
                <ValueRowsSkeleton rows={7} />
            </div>
        </CardShell>
    );
}

function HtmlHeadSkeleton() {
    return (
        <div className={SPLIT}>
            <PanelShell titleW={76}>
                <div className="grid gap-4 p-4">
                    {[60, 70, 82, 75].map((width) => (
                        <div key={width} className="grid gap-1.5">
                            <TextLine w={width} />
                            <Field className="h-10" />
                        </div>
                    ))}
                    <Select label={37} w={166} />
                    <Check w={108} />
                    <TextLine w={101} />
                </div>
            </PanelShell>
            <PanelShell
                titleW={33}
                actions={
                    <>
                        <IconBtn quiet />
                        <SplitBtn />
                    </>
                }
            >
                <EmptyState lines={2} />
            </PanelShell>
        </div>
    );
}

function LoremSkeleton() {
    return (
        <CardShell>
            <Bar
                className="gap-x-4 gap-y-2"
                actions={
                    <>
                        <IconBtn />
                        <SplitBtn />
                        <Divider />
                        <Btn w={98} />
                    </>
                }
            >
                <span className="flex items-center gap-2">
                    <Bone w={52} h={8} />
                    <span className={cn('h-8 w-20 rounded-lg border', LINE)} />
                </span>
                <Select label={16} w={112} />
                <Select label={40} w={104} />
                <Check w={150} />
            </Bar>
            <div className={cn('flex h-[33px] items-center border-b px-4', LINE)}>
                <Bone w={150} h={8} />
            </div>
            <div className="grid gap-6 p-4">
                {[5, 4, 3].map((n, p) => (
                    <span key={p} className="grid gap-2.5">
                        {Array.from({ length: n }, (_, i) => (
                            <Bone key={i} h={9} className={i === n - 1 ? 'w-2/3' : 'w-full'} />
                        ))}
                    </span>
                ))}
            </div>
        </CardShell>
    );
}

/** The outlined 32px text input of a footer row (Extra header…). */

function JwtSkeleton({ sign }: { sign: boolean }) {
    return (
        <div className={SPLIT}>
            <Editor
                titleW={sign ? 52 : 26}
                lines={sign ? [8, 40, 46, 8] : [52]}
                clearOnly
                settings={
                    <>
                        {sign && <Select w={82} />}
                        <Field eye className="w-44 flex-none basis-auto sm:w-56" />
                    </>
                }
                footer={
                    sign && (
                        <div className="grid gap-1 px-3 py-2">
                            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                                <Select label={40} w={92} />
                                <span className="flex min-w-0 flex-[1_1_15rem] items-center gap-2">
                                    <Bone w={66} h={8} />
                                    <span
                                        className={cn('h-8 min-w-0 flex-1 rounded-lg border', LINE)}
                                    />
                                </span>
                            </div>
                        </div>
                    )
                }
            />
            <PanelShell titleW={sign ? 40 : 58}>
                <EmptyState lines={3} />
            </PanelShell>
        </div>
    );
}

function AesSkeleton({ decrypt }: { decrypt: boolean }) {
    return (
        <div className={SPLIT}>
            <Editor
                titleW={decrypt ? 99 : 29}
                lines={[decrypt ? 70 : 40]}
                clearOnly
                settings={<Field eye className="w-48 flex-none basis-auto sm:w-60" />}
                footer={
                    !decrypt && (
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
                            <Select label={38} w={196} />
                            <Select label={22} w={106} />
                        </div>
                    )
                }
            />
            <PanelShell titleW={decrypt ? 71 : 70}>
                <EmptyState lines={3} />
            </PanelShell>
        </div>
    );
}

const TOTP_SELECTS = (
    <>
        <Select label={32} w={91} />
        <Select label={32} w={75} />
        <Select label={55} w={85} />
    </>
);

function TotpSkeleton({ setup }: { setup: boolean }) {
    return setup ? (
        <CardShell>
            <Bar
                className="gap-x-3"
                actions={
                    <>
                        <SplitBtn />
                        <Divider />
                        <Btn w={109} />
                    </>
                }
            >
                <BarField className="sm:max-w-44" />
                <BarField className="sm:max-w-60" />
                {TOTP_SELECTS}
            </Bar>
            <div className="grid min-h-0 flex-1 content-start gap-6 overflow-hidden p-6 md:grid-cols-[auto_1fr]">
                <span className="sk mx-auto size-56 rounded-xl" />
                <span className="grid content-start gap-4">
                    {[46, 56].map((w, i) => (
                        <span key={i} className="grid gap-2">
                            <Bone w={w} h={10} />
                            <Bone h={9} className={i ? 'w-4/5' : 'w-2/5'} />
                        </span>
                    ))}
                    <span className="grid gap-2">
                        <Bone h={9} className="w-full" />
                        <Bone h={9} className="w-3/5" />
                    </span>
                </span>
            </div>
        </CardShell>
    ) : (
        <CardShell>
            <Bar className="gap-x-3">
                <Field eye className="sm:max-w-md" />
                {TOTP_SELECTS}
            </Bar>
            <EmptyState card lines={4} />
        </CardShell>
    );
}

function JqSkeleton() {
    return (
        <div className={SPLIT}>
            <Editor titleW={34} lines={[50]} />
            <PanelShell
                titleW={48}
                settings={
                    <>
                        <Field className="min-w-36 basis-auto" />
                        {[66, 51, 30, 53].map((w) => (
                            <Check key={w} w={w} />
                        ))}
                    </>
                }
            >
                <EmptyState />
            </PanelShell>
        </div>
    );
}

function RobotsSkeleton() {
    return (
        <div className={SPLIT}>
            <Editor
                titleW={70}
                lines={[50, 36]}
                settings={
                    <div className="flex items-start gap-2">
                        <Field />
                        <Btn w={78} />
                    </div>
                }
            />
            <PanelShell
                titleW={30}
                settings={
                    <>
                        <Field className="min-w-36 basis-auto" />
                        <Select label={44} w={109} />
                    </>
                }
            >
                <EmptyState lines={3} />
            </PanelShell>
        </div>
    );
}

/** GraphQL: the query editor (stacked over the schema for Validate; endpoint, variables and headers for Request) beside the result. */
function GraphqlSkeleton({ task }: { task: TaskId }) {
    const query = [22, 30, 24, 6, 4];
    if (task === 'graphql-validate')
        return (
            <div className={SPLIT}>
                <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-3 @max-[70rem]/workspace:min-h-[560px]">
                    <Editor titleW={42} lines={query} clearOnly fill />
                    <Editor titleW={123} lines={[22, 30, 6, 0, 18, 22, 6]} clearOnly fill />
                </div>
                <PanelShell titleW={67}>
                    <EmptyState lines={3} />
                </PanelShell>
            </div>
        );
    if (task === 'graphql-request')
        return (
            <div className={SPLIT}>
                <Editor
                    titleW={42}
                    lines={query}
                    clearOnly
                    className="@max-[70rem]/workspace:min-h-[640px]"
                    action={<Btn w={73} phoneW={62} />}
                    settings={
                        <div className="flex min-w-0 flex-1 flex-wrap items-start gap-2">
                            <Field className="min-w-36 basis-auto" />
                            <Btn w={104} />
                        </div>
                    }
                    footer={
                        <div className="grid">
                            <span className="grid gap-1 px-3 pt-2">
                                <span className="flex h-4 items-center">
                                    <Bone w={90} h={8} />
                                </span>
                                <span className={cn('h-[62px] rounded-md border', LINE)} />
                            </span>
                            <span className="flex h-6 items-end px-3">
                                <span className="flex h-4 items-center">
                                    <Bone w={150} h={8} />
                                </span>
                            </span>
                            <span className="grid gap-1.5 p-3">
                                <span className="flex items-center gap-1.5">
                                    <span
                                        className={cn(
                                            'size-3.5 shrink-0 rounded-[4px] border',
                                            LINE,
                                        )}
                                    />
                                    <span className={cn('h-8 flex-1 rounded-md border', LINE)} />
                                    <span
                                        className={cn('h-8 flex-[1.4] rounded-md border', LINE)}
                                    />
                                    <span className="size-7 shrink-0" />
                                </span>
                                <span className="flex">
                                    <Btn w={63} quiet />
                                </span>
                            </span>
                        </div>
                    }
                />
                <PanelShell titleW={67}>
                    <EmptyState lines={3} />
                </PanelShell>
            </div>
        );
    return (
        <div className={SPLIT}>
            <Editor titleW={42} lines={query} clearOnly />
            <PanelShell titleW={task === 'graphql-minify' ? 58 : 66}>
                <EmptyState />
            </PanelShell>
        </div>
    );
}

/** Image tools share an import and result card. */
function ImageSkeleton({ task }: { task: TaskId }) {
    const settings =
        task === 'image-resize' ? (
            <>
                <Num label={10} w={96} />
                <Btn w={32} />
                <Num label={9} w={96} />
                <Select label={40} w={83} />
            </>
        ) : task === 'image-palette' ? (
            <>
                <Select label={44} w={57} />
                <span className="flex gap-1.5">
                    {[78, 46, 69, 55].map((w) => (
                        <Btn key={w} w={w} h={28} icon={false} />
                    ))}
                </span>
            </>
        ) : task === 'image-compress' ? (
            <>
                <Select label={40} w={83} />
                <Range labelW={38} valueW={28} track="w-28 sm:w-36" />
            </>
        ) : (
            <Select label={14} w={83} />
        );
    return (
        <div className={FILE_WORKSPACE}>
            <PanelShell
                titleW={64}
                actions={
                    <>
                        {task === 'qr-read' && <Btn w={142} />}
                        <IconBtn quiet />
                        {task !== 'image-favicon' && task !== 'qr-read' && <SplitBtn />}
                    </>
                }
                settings={
                    task === 'image-edit' ? (
                        <>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                {[26, 20, 62, 64].map((label) => (
                                    <Num key={label} label={label} w={80} />
                                ))}
                            </div>
                            <div className="flex min-w-0 flex-wrap items-center gap-2">
                                <Btn w={82} />
                                <Check w={82} />
                                <Check w={72} />
                                <Btn w={56} />
                                <Select label={36} w={82} />
                            </div>
                        </>
                    ) : task === 'image-resize' ||
                      task === 'image-compress' ||
                      task === 'image-convert' ? (
                        <span className="flex flex-wrap items-center gap-x-4 gap-y-2 sm:mr-2">
                            {settings}
                        </span>
                    ) : undefined
                }
            >
                {task === 'image-palette' && <Bar>{settings}</Bar>}
                <div className="flex min-h-64 flex-1 items-center">
                    <FileDropSkeleton className={WORKSPACE_DROP_ZONE} />
                </div>
            </PanelShell>
        </div>
    );
}

function utilitySkeleton(task: TaskId): ReactNode {
    switch (task) {
        case 'design-api':
        case 'media-api':
        case 'math-tools-api':
        case 'money-tools-api':
        case 'daily-tools-api':
        case 'barcode-api':
        case 'business-calculators-api':
        case 'business-documents-api':
        case 'text-bytes-api':
        case 'social-api':
        case 'stats-api':
        case 'random-values-api':
            return <JsonApiSkeleton />;
        case 'http-status-ref':
            return <GroupedSkeleton cards />;
        case 'ascii-ref':
            return <AsciiSkeleton />;
        case 'tz-browse':
            return <TimezoneSkeleton />;
        case 'mime-ref':
        case 'content-type-ref':
            return <GroupedSkeleton />;
        case 'id-uuid':
        case 'id-ulid':
            return <IdsSkeleton nano={false} />;
        case 'id-nanoid':
            return <IdsSkeleton nano />;
        case 'qr-create':
            return <QrSkeleton />;
        case 'git-branch-name':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-44"
                    controls={
                        <>
                            <Select label={30} w={110} />
                            <BarField className="sm:max-w-xl" />
                        </>
                    }
                    empty
                />
            );
        case 'cron-build':
            return <CronSkeleton />;
        case 'chmod-calc':
            return <ChmodSkeleton />;
        case 'jwt-decode':
        case 'jwt-sign':
            return <JwtSkeleton sign={task === 'jwt-sign'} />;
        case 'aes-encrypt':
        case 'aes-decrypt':
            return <AesSkeleton decrypt={task === 'aes-decrypt'} />;
        case 'totp-code':
        case 'totp-setup':
            return <TotpSkeleton setup={task === 'totp-setup'} />;
        case 'jq-run':
            return <JqSkeleton />;
        case 'graphql-format':
        case 'graphql-minify':
        case 'graphql-validate':
        case 'graphql-request':
            return <GraphqlSkeleton task={task} />;
        case 'image-resize':
        case 'image-compress':
        case 'image-convert':
        case 'image-favicon':
        case 'image-palette':
        case 'image-exif':
        case 'image-edit':
        case 'qr-read':
            return <ImageSkeleton task={task} />;
        case 'lorem-generate':
            return <LoremSkeleton />;
        case 'html-head-generate':
            return <HtmlHeadSkeleton />;
        case 'url-shorten':
            return <ShortenerSkeleton />;
        case 'timestamp-convert':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-xl"
                    actions={
                        <>
                            <Btn w={58} icon={false} />
                            <Btn w={86} icon={false} />
                            <Btn w={90} icon={false} />
                        </>
                    }
                    empty
                />
            );
        case 'timestamp-diff':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-48"
                    controls={
                        <>
                            <BarField className="sm:max-w-48" />
                            <Check w={118} />
                            <BarField className="sm:max-w-sm" />
                        </>
                    }
                    empty
                    emptyLines={[1, 2]}
                />
            );
        case 'timestamp-add':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-48"
                    controls={
                        <>
                            <Select w={73} />
                            <Num label={44} />
                            <Select label={14} w={78} />
                        </>
                    }
                    empty
                    emptyLines={[1, 2]}
                />
            );
        case 'semver-check':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-xs"
                    controls={<BarField className="sm:max-w-sm" />}
                    empty
                    emptyLines={[1, 2]}
                />
            );
        case 'password-cost':
            return (
                <ConverterSkeleton
                    fieldWidth="hidden"
                    controls={<Select label={55} w={87} />}
                    actions={<Btn w={113} />}
                    empty
                    emptyLines={[2, 3]}
                />
            );
        case 'semver-sort':
            return (
                <div className={SPLIT}>
                    <Editor titleW={56} lines={[]} clearOnly />
                    <PanelShell
                        titleW={44}
                        actions={<Select w={118} />}
                        settings={
                            <>
                                <Field className="min-w-36 basis-auto" />
                            </>
                        }
                    >
                        <EmptyState card lines={1} phoneLines={2} />
                    </PanelShell>
                </div>
            );
        case 'semver-api':
            return <JsonApiSkeleton selectW={141} />;
        case 'gitignore-generate':
            return <GitignoreSkeleton />;
        case 'license-generate':
            return <LicenseSkeleton />;
        case 'docker-to-compose':
        case 'compose-to-docker':
            return (
                <div className={SPLIT}>
                    <Editor titleW={task === 'docker-to-compose' ? 76 : 98} lines={[]} clearOnly />
                    <PanelShell titleW={task === 'docker-to-compose' ? 98 : 76}>
                        <EmptyState card lines={3} phoneLines={5} />
                    </PanelShell>
                </div>
            );
        case 'msgpack-decode':
        case 'cbor-decode':
        case 'protobuf-decode':
            return (
                <div className={SPLIT}>
                    <Editor
                        titleW={
                            { 'msgpack-decode': 92, 'cbor-decode': 38, 'protobuf-decode': 56 }[task]
                        }
                        lines={[]}
                        clearOnly
                        action={<Select w={77} />}
                    />
                    <PanelShell titleW={36}>
                        <EmptyState card lines={3} phoneLines={4} />
                    </PanelShell>
                </div>
            );
        case 'msgpack-encode':
        case 'cbor-encode':
            return (
                <div className={SPLIT}>
                    <Editor titleW={36} lines={[]} clearOnly />
                    <PanelShell titleW={task === 'msgpack-encode' ? 92 : 38}>
                        <EmptyState card lines={3} phoneLines={task === 'msgpack-encode' ? 4 : 3} />
                    </PanelShell>
                </div>
            );
        case 'project-files-api':
            return <JsonApiSkeleton selectW={148} />;
        case 'docker-api':
            return <JsonApiSkeleton selectW={183} />;
        case 'binary-api':
            return <JsonApiSkeleton selectW={180} />;
        case 'tz-world-clock':
            return <WorldClockSkeleton />;
        case 'unit-data':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-48"
                    controls={
                        <>
                            <Select label={24} w={140} />
                            <Select label={44} w={150} />
                        </>
                    }
                    rows={7}
                />
            );
        case 'unit-time':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-48"
                    controls={<Select label={24} w={120} />}
                    rows={10}
                />
            );
        case 'unit-timezone':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-64"
                    controls={
                        <>
                            <Select label={14} w={150} />
                            <Select label={16} w={190} />
                        </>
                    }
                    actions={<Btn w={58} icon={false} />}
                    empty
                />
            );
        case 'css-unit-convert':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-40"
                    controls={
                        <>
                            <Select label={24} w={130} />
                            <Select label={56} w={96} />
                            <Select label={52} w={96} />
                            <Select w={96} />
                        </>
                    }
                    body={<CssUnitsBody />}
                />
            );
        case 'number-base-convert':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-sm"
                    controls={
                        <>
                            <Select label={46} w={96} />
                            <Select label={24} w={76} />
                            <Check w={40} />
                            <Select label={70} w={58} />
                        </>
                    }
                    empty
                />
            );
        case 'color-picker':
            return <ColorPickerSkeleton />;
        case 'color-palette':
            return <PaletteSkeleton />;
        case 'regex-test':
            return (
                <div className={SPLIT}>
                    <Editor
                        titleW={64}
                        lines={[]}
                        settings={
                            <div className="grid gap-2">
                                <span className="flex items-center gap-2">
                                    <BarField className="flex-1 sm:max-w-none" />
                                    {[0, 1, 2, 3, 4, 5].map((i) => (
                                        <span
                                            key={i}
                                            className={cn(
                                                'size-8 shrink-0 rounded-lg border',
                                                LINE,
                                            )}
                                        />
                                    ))}
                                </span>
                                <BarField className="sm:max-w-none" />
                            </div>
                        }
                    />
                    <PanelShell titleW={56}>
                        <EmptyState />
                    </PanelShell>
                </div>
            );
        case 'regex-escape':
            return (
                <div className={SPLIT}>
                    <Editor titleW={32} lines={[]} />
                    <PanelShell
                        titleW={56}
                        actions={
                            <span className="flex gap-1.5">
                                <span className="sk h-7 w-16 rounded-full" />
                                <span className="sk h-7 w-20 rounded-full" />
                            </span>
                        }
                    >
                        <EmptyState />
                    </PanelShell>
                </div>
            );
        case 'web-playground':
        case 'web-live':
            return (
                <div className={SPLIT}>
                    <Editor
                        titleW={task === 'web-live' ? 80 : 64}
                        lines={[]}
                        settings={
                            task === 'web-live' ? (
                                <div className="flex gap-1.5">
                                    {[52, 44, 86].map((w) => (
                                        <span
                                            key={w}
                                            className="sk h-7 rounded-full"
                                            style={{ width: w }}
                                        />
                                    ))}
                                </div>
                            ) : undefined
                        }
                    />
                    <PanelShell titleW={56}>
                        <EmptyState />
                    </PanelShell>
                </div>
            );
        case 'svg-optimize':
        case 'svg-preview':
        case 'spam-check':
        case 'temp-email-check':
        case 'free-email-check':
            return (
                <div className={SPLIT}>
                    <Editor
                        titleW={task === 'svg-optimize' ? 55 : task === 'spam-check' ? 64 : 120}
                        lines={[]}
                        clearOnly={task === 'svg-optimize'}
                        settings={
                            task === 'svg-optimize' && (
                                <>
                                    <Select w={144} />
                                    <Select label={48} w={64} />
                                    <Check w={64} />
                                </>
                            )
                        }
                    />
                    <PanelShell titleW={task === 'svg-preview' ? 56 : 72}>
                        <EmptyState />
                    </PanelShell>
                </div>
            );
        case 'spam-browse':
            return <GroupedSkeleton chips />;
        case 'json-api':
        case 'xml-api':
        case 'yaml-api':
        case 'css-api':
        case 'js-api':
        case 'html-api':
        case 'redactor-api':
        case 'svg-css-api':
        case 'check-api':
        case 'asn-api':
        case 'mermaid-api':
        case 'db-diagram-api':
        case 'token-api':
        case 'mail-headers-api':
        case 'sql-api':
            return <JsonApiSkeleton />;
        case 'csv-from-excel':
            return (
                <div className={SPLIT}>
                    <PanelShell titleW={68} actions={<IconBtn quiet />}>
                        <FileDropSkeleton />
                    </PanelShell>
                    <PanelShell titleW={40} actions={<Select w={74} />}>
                        <EmptyState card lines={3} phoneLines={4} />
                    </PanelShell>
                </div>
            );
        case 'csv-to-excel':
            return (
                <div className={SPLIT}>
                    <Editor titleW={30} lines={[]} clearOnly />
                    <PanelShell titleW={40}>
                        <EmptyState card lines={3} phoneLines={3} />
                    </PanelShell>
                </div>
            );
        // The Task dropdown is as wide as the first task's name
        case 'csv-api':
            return <JsonApiSkeleton selectW={110} />;
        case 'md-api':
            return <JsonApiSkeleton selectW={95} />;
        case 'sample-api':
        case 'fancy-api':
        case 'art-api':
        case 'hash-api':
        case 'password-api':
        case 'phrase-api':
        case 'rsa-api':
            return <JsonApiSkeleton selectW={102} />;
        case 'cert-api':
            return <JsonApiSkeleton selectW={94} />;
        case 'ids-api':
            return <JsonApiSkeleton selectW={80} />;
        case 'qr-api':
        case 'share-api':
            return <JsonApiSkeleton selectW={88} />;
        case 'branch-api':
            return <JsonApiSkeleton selectW={83} />;
        case 'cron-api':
            return <JsonApiSkeleton selectW={91} />;
        case 'short-api':
            return <JsonApiSkeleton selectW={95} />;
        case 'b64-api':
        case 'url-api':
        case 'entity-api':
        case 'leet-api':
            return <JsonApiSkeleton selectW={93} />;
        case 'uni-api':
        case 'emoji-api':
            return <JsonApiSkeleton selectW={92} />;
        case 'timestamp-api':
        case 'css-unit-api':
        case 'base-api':
        case 'color-api':
            return <JsonApiSkeleton selectW={95} />;
        case 'tz-api':
            return <JsonApiSkeleton selectW={117} />;
        case 'units-api':
            return <JsonApiSkeleton selectW={102} />;
        case 'status-api':
        case 'mime-api':
        case 'ctype-api':
        case 'ascii-api':
            return <JsonApiSkeleton selectW={90} />;
        case 'text-api':
            return <JsonApiSkeleton selectW={124} />;
        case 'regex-api':
            return <JsonApiSkeleton selectW={74} />;
        case 'request-api':
        case 'curl-api':
        case 'ip-api':
        case 'ua-api':
        case 'rss-api':
            return <JsonApiSkeleton selectW={95} />;
        case 'webhook-api':
            return <JsonApiSkeleton selectW={110} />;
        case 'dns-api':
            return <JsonApiSkeleton selectW={92} />;
        case 'headers-api':
            return <JsonApiSkeleton selectW={82} />;
        case 'cors-api':
        case 'temp-email-api':
        case 'free-email-api':
        case 'spam-api':
            return <JsonApiSkeleton selectW={86} />;
        case 'chmod-api':
            return <JsonApiSkeleton selectW={95} />;
        case 'lorem-api':
            return <JsonApiSkeleton selectW={102} />;
        case 'html-head-api':
            return <JsonApiSkeleton selectW={155} />;
        case 'jwt-api':
        case 'encrypt-api':
            return <JsonApiSkeleton selectW={94} />;
        case 'totp-api':
            return <JsonApiSkeleton selectW={80} />;
        case 'jq-api':
            return <JsonApiSkeleton selectW={72} />;
        case 'toml-api':
            return <JsonApiSkeleton selectW={90} />;
        case 'env-api':
            return <JsonApiSkeleton selectW={86} />;
        case 'ssl-api':
            return <JsonApiSkeleton selectW={86} />;
        case 'whois-api':
            return <JsonApiSkeleton selectW={92} />;
        case 'og-api':
            return <JsonApiSkeleton selectW={95} />;
        case 'robots-api':
            return <JsonApiSkeleton selectW={132} />;
        case 'graphql-api':
            return <JsonApiSkeleton selectW={90} />;
        default:
            return networkSkeleton(task);
    }
}

/** Web & network pages: a bar over a card, or an editor beside a panel, at their own sizes. */
function networkSkeleton(task: TaskId): ReactNode {
    const split = (titleW: number, panelW: number, top?: ReactNode) => (
        <div className={SPLIT}>
            {top ?? <Editor titleW={titleW} lines={[]} />}
            <PanelShell titleW={panelW}>
                <EmptyState />
            </PanelShell>
        </div>
    );
    switch (task) {
        case 'api-request':
            return split(
                0,
                64,
                <PanelShell
                    titleW={56}
                    actions={<IconBtn />}
                    settings={
                        <div className="flex min-w-0 flex-wrap gap-2">
                            <span className="flex min-w-0 flex-wrap items-center gap-2">
                                <Select label={40} w={90} />
                                <BarField className="sm:max-w-none" />
                            </span>
                            <span className="flex min-w-0 flex-wrap items-center gap-2">
                                <Select label={52} w={92} />
                            </span>
                        </div>
                    }
                >
                    <div className={cn('flex gap-1.5 border-b px-3 py-2', LINE)}>
                        {[60, 70, 44, 40].map((w) => (
                            <span key={w} className="sk h-7 rounded-full" style={{ width: w }} />
                        ))}
                    </div>
                    <div className="grid gap-1.5 p-3">
                        {[0, 1].map((i) => (
                            <span key={i} className="flex items-center gap-1.5">
                                <span className={cn('size-3.5 rounded-[4px] border', LINE)} />
                                <span className={cn('h-8 flex-1 rounded-md border', LINE)} />
                                <span className={cn('h-8 flex-[1.4] rounded-md border', LINE)} />
                            </span>
                        ))}
                    </div>
                </PanelShell>,
            );
        case 'api-load':
            return split(
                0,
                56,
                <PanelShell titleW={52} actions={<Btn w={64} />}>
                    <div className="grid gap-2 p-3">
                        <BarField className="sm:max-w-none" />
                        <Btn w={92} quiet />
                    </div>
                    <div className="flex flex-wrap gap-4 p-3">
                        <Select label={40} w={70} />
                        <Select label={46} w={110} />
                        <Select label={52} w={80} />
                    </div>
                </PanelShell>,
            );
        case 'curl-convert':
            return (
                <div className={SPLIT}>
                    <Editor titleW={90} lines={[]} clearOnly />
                    <PanelShell titleW={36} settings={<Select label={55} w={78} />}>
                        <EmptyState />
                    </PanelShell>
                </div>
            );
        case 'curl-run':
            return split(
                90,
                64,
                <Editor titleW={90} lines={[]} clearOnly action={<Btn w={73} phoneW={62} />} />,
            );
        case 'headers-parse':
            return split(80, 56);
        case 'rss-analyze':
            return split(64, 36);
        case 'webhook-inbox':
            return (
                <div className="flex h-full min-h-[480px] flex-col gap-3">
                    <div className={cn(SHELL, 'flex-row! items-center gap-2 p-3')}>
                        <Bone w={80} h={8} />
                        <span className={cn('h-7 flex-1 rounded-md border', LINE)} />
                        <Btn w={64} />
                        <Btn w={106} />
                        <Btn w={110} quiet />
                    </div>
                    <div className="grid min-h-0 flex-1 gap-3 *:last:min-h-[360px] max-lg:flex-none lg:grid-cols-[20rem_minmax(0,1fr)]">
                        <PanelShell titleW={84} actions={<Bone w={60} h={8} />}>
                            <span className="flex justify-center py-6">
                                <Bone w={100} h={8} />
                            </span>
                        </PanelShell>
                        <PanelShell titleW={60}>
                            <EmptyState />
                        </PanelShell>
                    </div>
                </div>
            );
        case 'ws-test':
            return (
                <CardShell>
                    <Bar className="gap-x-3" actions={<Btn w={76} icon={false} />}>
                        <BarField className="sm:max-w-md" />
                        <Bone w={90} h={8} />
                    </Bar>
                    <EmptyState card />
                    <div className={cn('flex items-end gap-2 border-t p-3', LINE)}>
                        <span className={cn('h-12 flex-1 rounded-lg border', LINE)} />
                        <Btn w={64} />
                    </div>
                </CardShell>
            );
        case 'cors-check':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-md"
                    controls={
                        <>
                            <BarField className="sm:max-w-56" />
                            <Select label={40} w={80} />
                            <BarField className="sm:max-w-56" />
                            <Check w={90} />
                        </>
                    }
                    actions={<Btn w={70} />}
                    empty
                />
            );
        case 'dns-lookup':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-md"
                    controls={<Select label={46} w={110} />}
                    actions={<Btn w={90} />}
                    body={<EmptyState />}
                />
            );
        case 'headers-security':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-md"
                    actions={<Btn w={81} />}
                    body={<EmptyState lines={4} phoneLines={6} />}
                />
            );
        case 'csp-build':
            return <CspSkeleton />;
        case 'ssl-check':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-md"
                    controls={<Num label={26} />}
                    actions={<Btn w={81} />}
                    body={<EmptyState lines={3} />}
                />
            );
        case 'whois-lookup':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-md"
                    actions={<Btn w={90} />}
                    body={<EmptyState />}
                />
            );
        case 'og-preview':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-xl"
                    actions={<Btn w={90} />}
                    body={<EmptyState lines={3} />}
                />
            );
        case 'sitemap-check':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-xl"
                    actions={<Btn w={81} />}
                    body={<EmptyState lines={3} />}
                />
            );
        case 'robots-check':
            return <RobotsSkeleton />;
        case 'ip-analyze':
            return <ConverterSkeleton fieldWidth="sm:max-w-md" actions={<Btn w={70} />} empty />;
        case 'ip-cidr':
            return <ConverterSkeleton fieldWidth="sm:max-w-md" empty />;
        case 'ua-analyze':
            return <ConverterSkeleton fieldWidth="sm:max-w-none" actions={<Btn w={66} />} empty />;
        case 'ua-samples':
            return <GroupedSkeleton table />;
        case 'stun-check':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-md"
                    actions={
                        <>
                            <Btn w={120} icon={false} />
                            <Btn w={70} />
                        </>
                    }
                    empty
                />
            );
        case 'turn-check':
            return (
                <ConverterSkeleton
                    fieldWidth="sm:max-w-sm"
                    controls={
                        <>
                            <BarField className="sm:max-w-44" />
                            <Field className="sm:max-w-56" eye />
                        </>
                    }
                    actions={<Btn w={70} />}
                    empty
                />
            );
        case 'rss-url':
            return <ConverterSkeleton fieldWidth="sm:max-w-lg" actions={<Btn w={70} />} empty />;
        case 'sample-generate':
            // Rows and the view switch; the field list beside the table of people
            return (
                <CardShell>
                    <Bar
                        className="gap-x-4"
                        actions={
                            <>
                                <Btn w={104} />
                                <Btn w={64} />
                                <SplitBtn />
                            </>
                        }
                    >
                        <Select label={47} w={110} />
                        <span className="flex items-center gap-2">
                            <Bone w={30} h={8} />
                            <span className={cn('h-8 w-20 rounded-lg border', LINE)} />
                        </span>
                        <span className="flex gap-1.5">
                            {[52, 48, 44, 44, 88].map((w, i) => (
                                <span
                                    key={i}
                                    className="sk h-7 rounded-full"
                                    style={{ width: w }}
                                />
                            ))}
                        </span>
                    </Bar>
                    <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] lg:grid-cols-[15rem_minmax(0,1fr)] lg:grid-rows-1">
                        <div className={cn('border-b lg:border-r lg:border-b-0', LINE)}>
                            <div className="flex h-10 items-center justify-between px-4">
                                <Bone w={66} h={10} />
                                <Bone w={48} h={10} />
                            </div>
                            <div className="hidden content-start gap-2.5 px-4 pb-3 lg:grid">
                                {Array.from({ length: 12 }, (_, i) => (
                                    <span key={i} className="flex items-center gap-2">
                                        <span
                                            className={cn('size-3.5 rounded-[4px] border', LINE)}
                                        />
                                        <Bone w={60 + ((i * 23) % 50)} h={8} />
                                    </span>
                                ))}
                            </div>
                        </div>
                        <div>
                            <div
                                className={cn(
                                    'flex h-[33px] items-center gap-8 border-b bg-slate-50 px-4 dark:bg-zinc-800',
                                    LINE,
                                )}
                            >
                                {[20, 70, 110, 80, 90, 50, 60].map((w, i) => (
                                    <Bone key={i} w={w} h={7} />
                                ))}
                            </div>
                            <NRows n={14} cols={[20, 90, 150, 80, 110, 60, 70]} />
                        </div>
                    </div>
                </CardShell>
            );
        case 'text-share':
            // The text pad beside your shared texts
            return (
                <div className={SHARE_PANES}>
                    <Editor
                        titleW={32}
                        lines={[]}
                        meta={175}
                        header={
                            // The title field, Clear, then Format and Share
                            <div
                                className={cn(
                                    'flex min-h-11 shrink-0 flex-wrap items-center gap-2 border-b py-[5px] pr-2 pl-4 max-sm:pr-1 max-sm:pl-3',
                                    LINE,
                                )}
                            >
                                <span
                                    className={cn(
                                        'flex h-8 min-w-20 flex-1 items-center rounded-lg border bg-slate-50 px-2.5 dark:bg-white/5',
                                        LINE,
                                    )}
                                >
                                    <Bone w={56} h={9} />
                                </span>
                                <IconBtn quiet />
                                <span className="mr-2 ml-auto flex items-center gap-2">
                                    <Select label={38} w={75} />
                                    <Btn w={73} phoneW={66} />
                                </span>
                            </div>
                        }
                    />
                    <PanelShell titleW={130} settings={<Bone w={8} h={8} />} flush>
                        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto">
                            <EmptyState lines={3} />
                        </div>
                    </PanelShell>
                </div>
            );
        case 'sample-library':
            // Search and type; snippets by kind beside the open one
            return (
                <CardShell>
                    <Bar className="gap-x-3" actions={<SplitBtn />}>
                        <BarField className="sm:max-w-sm" />
                        <Select label={30} w={110} />
                    </Bar>
                    <div className="grid min-h-0 flex-1 lg:grid-cols-[20rem_minmax(0,1fr)]">
                        <div className={cn('border-b lg:border-r lg:border-b-0', LINE)}>
                            {[0, 1].map((g) => (
                                <div key={g}>
                                    <NBand w={40} />
                                    {[0, 1, 2, 3].map((i) => (
                                        <div key={i} className="grid gap-1.5 px-4 py-2.5">
                                            <Bone w={130 + ((i * 29) % 60)} h={10} />
                                            <Bone w={180} h={7} />
                                        </div>
                                    ))}
                                </div>
                            ))}
                        </div>
                        <div>
                            <div className={cn('flex items-start gap-3 border-b px-4 py-3', LINE)}>
                                <div className="grid flex-1 gap-2">
                                    <Bone w={170} h={11} />
                                    <Bone w={260} h={8} />
                                </div>
                                <Btn w={112} />
                                <Btn w={64} />
                            </div>
                            <div className="grid gap-2.5 px-4 py-3">
                                {[20, 40, 55, 35, 60, 45, 30, 50, 25].map((w, i) => (
                                    <Bone key={i} h={8} w={`${w}%`} />
                                ))}
                            </div>
                        </div>
                    </div>
                </CardShell>
            );
        default:
            return null;
    }
}

/** The loading outline for a security page: its own layout, at its own sizes. */
export function PageSkeleton({ task, label }: { task: TaskId; label: string }) {
    if (isDocumentTask(task)) {
        const kind = documentKind(task);
        const spec = documentSpec(kind);
        const field = (label: number, height = 32) => (
            <div className="grid min-w-0 flex-1 gap-1">
                <span className="flex h-4 items-center">
                    <Bone w={label} h={8} />
                </span>
                <span className={cn('rounded-lg border', LINE)} style={{ height }} />
            </div>
        );
        return (
            <div className={cn(EVEN_SPLIT, 'sec-skeleton')} aria-label={label}>
                <PanelShell titleW={104} settings={hasPrices(kind) && <Select label={44} w={75} />}>
                    <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
                        {field(98)}
                        {field(67)}
                        {field(43, 64)}
                        {field(52, 64)}
                        {spec.deadline && field(61)}
                        {spec.reference && field(113)}
                    </div>
                    <div className={cn('border-y', LINE)}>
                        <Bar actions={<Btn w={83} />}>
                            <Bone w={62} h={12} />
                        </Bar>
                        <div className="grid gap-2 p-4">
                            <div className="flex items-end gap-2">
                                {field(72)}
                                <IconBtn />
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {hasItemDate(kind) && field(58)}
                                {field(55)}
                                {hasPrices(kind) && field(48)}
                            </div>
                        </div>
                    </div>
                    <div className="grid gap-3 p-4">
                        {hasTax(kind) && (
                            <div className="grid grid-cols-2 gap-3">
                                {field(67)}
                                {field(45)}
                                {hasShipping(kind) && field(53)}
                            </div>
                        )}
                        {field(32, 64)}
                    </div>
                </PanelShell>
                <PanelShell titleW={50} flush>
                    <EmptyState lines={2} />
                </PanelShell>
            </div>
        );
    }
    if (isEverydayTask(task)) {
        const [, slug] = everydaySpec(task);
        const fields = utilityFields(slug).filter(
            (field) => slug !== 'scientific' || !['answer', 'memory'].includes(field.key),
        );
        const manual = slug === 'scientific' || isRandomUtility(slug) || isLiveClock(slug);
        return (
            <div className="sec-skeleton flex h-full min-h-0 flex-col" aria-label={label}>
                <PanelShell
                    titleW={Math.min(196, label.length * 7)}
                    settings={
                        <>
                            {fields.map((field) => (
                                <div key={field.key} className="flex items-center gap-2">
                                    <Bone w={Math.min(115, field.label.length * 6)} h={9} />
                                    {field.kind === 'choice' ? (
                                        <Select w={106} />
                                    ) : (
                                        <Btn
                                            w={
                                                field.kind === 'number'
                                                    ? 84
                                                    : field.kind === 'multiline'
                                                      ? 256
                                                      : 176
                                            }
                                        />
                                    )}
                                </div>
                            ))}
                            {slug === 'countdown' && <Num label={110} w={208} />}
                            {slug === 'pomodoro' &&
                                [62, 90, 92, 136].map((width) => (
                                    <Num key={width} label={width} w={64} />
                                ))}
                        </>
                    }
                    actions={
                        slug === 'pomodoro' ? (
                            <>
                                <Btn w={61} />
                                <Btn w={52} />
                                <Btn w={58} />
                            </>
                        ) : manual ? (
                            <Btn w={84} />
                        ) : (
                            <>
                                <IconBtn />
                                <IconBtn />
                            </>
                        )
                    }
                >
                    {slug === 'scientific' && (
                        <div
                            className={cn(
                                'flex flex-wrap items-start gap-3 border-b px-4 py-3',
                                LINE,
                            )}
                        >
                            {[16, 12].map((count) => (
                                <div key={count} className="grid min-w-0 grid-cols-4 gap-1.5">
                                    {Array.from({ length: count }, (_, index) => (
                                        <Btn key={index} w={40} />
                                    ))}
                                </div>
                            ))}
                            <div className="flex flex-wrap gap-2">
                                {[54, 54, 60].map((width, index) => (
                                    <Btn key={index} w={width} />
                                ))}
                            </div>
                        </div>
                    )}
                    {isBarcode(slug) ? (
                        <WorkSkeleton
                            kind="image"
                            label="Rendering barcode"
                            image={{ width: 352, height: 96 }}
                        />
                    ) : manual ? (
                        <EmptyState lines={1} />
                    ) : (
                        <ValueRowsSkeleton rows={3} />
                    )}
                </PanelShell>
            </div>
        );
    }
    if (isDeveloperTask(task)) {
        const [, slug] = specFor(task);
        if (isReference(slug) || slug === 'browser' || slug === 'keyboard')
            return (
                <div className="sec-skeleton flex h-full min-h-0 flex-col" aria-label={label}>
                    <PanelShell
                        titleW={slug === 'browser' ? 107 : 68}
                        settings={isReference(slug) && <Field className="w-64 max-w-full" />}
                        actions={
                            <>
                                <IconBtn />
                                <IconBtn />
                            </>
                        }
                    >
                        {slug === 'keyboard' ? (
                            <EmptyState lines={1} />
                        ) : (
                            <NRows n={8} cols={[100, 180]} />
                        )}
                    </PanelShell>
                </div>
            );
        const fields = fieldsFor(slug);
        const structured = isRequestSnippet(slug) || slug === 'conventional-commit';
        const settings = fields.some((field) => field.kind !== 'multiline') && (
            <>
                {fields
                    .filter((field) => field.kind !== 'multiline')
                    .map((field) =>
                        field.kind === 'number' ? (
                            <Num key={field.key} label={64} w={84} />
                        ) : field.kind === 'choice' ? (
                            <Select key={field.key} label={64} w={100} />
                        ) : (
                            <Field key={field.key} className="w-44" />
                        ),
                    )}
            </>
        );
        const extra = fields.some((field) => field.kind === 'multiline') && (
            <div className="grid gap-3 px-4 py-3">
                {fields
                    .filter((field) => field.kind === 'multiline')
                    .map((field) => (
                        <div key={field.key} className="grid gap-1">
                            <Bone w={85} h={16} />
                            <CodeBlock h={64} />
                        </div>
                    ))}
            </div>
        );
        return (
            <div className={cn(EVEN_SPLIT, 'sec-skeleton')} aria-label={label}>
                {structured ? (
                    <PanelShell
                        titleW={slug === 'conventional-commit' ? 102 : 57}
                        settings={settings}
                    >
                        <div className={cn('grid gap-1 border-b px-4 py-3', LINE)}>
                            <Bone w={44} h={16} />
                            <Field className="w-full" />
                        </div>
                        {extra}
                    </PanelShell>
                ) : (
                    <Editor titleW={40} lines={[180, 144, 156, 98]} importFile />
                )}
                <PanelShell titleW={45} settings={!structured && settings}>
                    {!structured && extra}
                    <EmptyState lines={1} />
                </PanelShell>
            </div>
        );
    }
    if (isMediaTask(task)) {
        const slug = mediaSlug(task);
        const recording = isRecorder(slug);
        const file = !recording && !isMediaGenerator(slug);
        const defaults = mediaDefaults(slug);
        const fields = mediaFields(slug).filter(
            ({ key }) =>
                !(
                    slug === 'video-frames' &&
                    defaults.mode === 'Single frame' &&
                    (key === 'end' || key === 'interval')
                ),
        );
        const controls = (
            <>
                {fields.map((field) => {
                    const width = Math.round(field.label.length * 5.5);
                    return field.kind === 'number' ? (
                        <Num key={field.key} label={width} w={84} />
                    ) : field.kind === 'choice' ? (
                        <Select key={field.key} label={width} w={100} />
                    ) : (
                        <span key={field.key} className="flex items-center gap-2">
                            <Bone w={width} h={8} />
                            {field.kind === 'color' && <Btn w={36} />}
                            <Btn w={field.kind === 'color' ? 112 : 176} />
                        </span>
                    );
                })}
            </>
        );
        return (
            <div className={cn(FILE_WORKSPACE, 'sec-skeleton')} aria-label={label}>
                <PanelShell
                    titleW={recording ? 66 : 43}
                    settings={fields.length > 0 && controls}
                    actions={
                        <>
                            {file && <IconBtn quiet />}
                            <Btn w={recording ? 109 : file ? 73 : 83} />
                        </>
                    }
                >
                    {file ? <CenteredFileDropSkeleton /> : <EmptyState lines={1} />}
                </PanelShell>
            </div>
        );
    }
    if (isPdfWorkflow(task)) {
        const slug = pdfWorkflowSlug(task);
        const initial = pdfVisibleFields(slug, defaultsForPdf(slug));
        const images = slug === 'images-to-pdf';
        const password =
            !images && !['html-to-pdf', 'word-to-pdf', 'powerpoint-to-pdf'].includes(slug);
        const settings = (
            <>
                {initial.map((field) => {
                    const width = images
                        ? field.key === 'paper'
                            ? 59
                            : 63
                        : Math.round(field.label.length * 5.5);
                    return field.kind === 'number' ? (
                        <Num key={field.key} label={width} w={84} />
                    ) : field.kind === 'choice' ? (
                        <Select
                            key={field.key}
                            label={width}
                            w={images ? (field.key === 'paper' ? 111 : 92) : 100}
                        />
                    ) : (
                        <span key={field.key} className="flex items-center gap-2">
                            <Bone w={width} h={8} />
                            {field.kind === 'color' && <Btn w={36} />}
                            <Btn w={field.kind === 'color' ? 112 : 176} />
                        </span>
                    );
                })}
            </>
        );
        return (
            <div className={cn(FILE_WORKSPACE, 'sec-skeleton')} aria-label={label}>
                <PanelShell
                    titleW={EDIT_PDF.includes(slug) ? 78 : READ_PDF.includes(slug) ? 96 : 43}
                    actions={
                        <>
                            <IconBtn />
                            <Btn w={93} />
                            {EDIT_PDF.includes(slug) && <Btn w={86} />}
                        </>
                    }
                    settings={
                        (password || initial.length > 0) && (
                            <>
                                {password && <Field eye className="w-48" />}
                                {settings}
                            </>
                        )
                    }
                >
                    {slug === 'html-to-pdf' && (
                        <div className="p-4">
                            <Bone w={75} h={10} />
                            <div className={cn('mt-2 min-h-48 rounded-lg border', LINE)} />
                        </div>
                    )}
                    <div className="flex min-h-64 flex-1 items-center">
                        <FileDropSkeleton className={WORKSPACE_DROP_ZONE} />
                    </div>
                </PanelShell>
            </div>
        );
    }
    if (isImageWorkflow(task)) {
        const slug = imageWorkflowSlug(task);
        const webcam = slug === 'webcam';
        const { fields, groups } = imageSettingsLayout(slug, imageDefaults(slug));
        const manual =
            !AUTOMATIC_IMAGE_TASKS.includes(slug) && !imageEffect(slug) && slug !== 'viewer';
        const group = groups?.[0];
        const controls = (items: typeof fields) =>
            items.map((field) => {
                const labelWidth = Math.round(field.label.length * 5.7);
                if (field.key === 'position') return <Range key={field.key} labelW={labelWidth} />;
                if (field.kind === 'number')
                    return <Num key={field.key} label={labelWidth} w={84} />;
                if (field.kind === 'choice')
                    return (
                        <Select
                            key={field.key}
                            label={labelWidth}
                            w={Math.round(String(field.initial).length * 6.2 + 50)}
                        />
                    );
                return (
                    <span key={field.key} className="flex items-center gap-2">
                        <Bone w={labelWidth} h={8} />
                        {field.kind === 'color' && <Btn w={36} />}
                        <Btn w={field.kind === 'color' ? 112 : 176} />
                    </span>
                );
            });
        return (
            <div className={cn(FILE_WORKSPACE, 'sec-skeleton')} aria-label={label}>
                <PanelShell
                    titleW={slug === 'viewer' ? 91 : webcam ? 37 : 43}
                    actions={
                        slug === 'dimensions' ? (
                            <span
                                className={cn(
                                    'inline-flex h-[34px] items-center rounded-lg border',
                                    LINE,
                                )}
                            >
                                <IconBtn quiet />
                                <IconBtn quiet />
                                <span className="grid w-8 place-items-center">
                                    <Bone w={14} h={14} />
                                </span>
                                <span className="grid w-6 place-items-center">
                                    <Bone w={8} h={6} />
                                </span>
                            </span>
                        ) : webcam ? (
                            <Btn w={112} />
                        ) : (
                            <>
                                <IconBtn />
                                {manual && <Btn w={slug === 'gif-maker' ? 79 : 111} />}
                            </>
                        )
                    }
                    settings={
                        (group ||
                            fields.length > 0 ||
                            slug === 'extract-images' ||
                            slug === 'viewer') && (
                            <div className="grid min-w-0 gap-2.5">
                                {slug === 'extract-images' && <Field eye className="w-48" />}
                                {groups && (
                                    <div>
                                        <TabsSkeleton
                                            widths={groups.map(({ label }) =>
                                                Math.round(label.length * 6.2 + 16),
                                            )}
                                        />
                                    </div>
                                )}
                                <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-2">
                                    {controls(group?.fields ?? fields)}
                                    {slug === 'viewer' && (
                                        <>
                                            <Btn w={74} />
                                            <Btn w={50} />
                                            <Num label={54} />
                                            <Btn w={40} />
                                        </>
                                    )}
                                </div>
                            </div>
                        )
                    }
                >
                    {webcam ? (
                        <>
                            <EmptyState lines={1} />
                        </>
                    ) : (
                        <div className="flex min-h-64 flex-1 items-center">
                            <FileDropSkeleton className={WORKSPACE_DROP_ZONE} />
                        </div>
                    )}
                </PanelShell>
            </div>
        );
    }
    if (isLocalFilesTask(task)) {
        const configurable =
            imageBatchTask(task) || task === 'zip-create' || task === 'file-rename';
        const settings = configurable && (
            <>
                {task === 'zip-create' && (
                    <>
                        <Field />
                        <Check w={74} />
                    </>
                )}
                {task === 'file-rename' && (
                    <>
                        <Field />
                        <Field />
                        <Field />
                        <Select label={57} w={86} />
                        <Num label={70} w={96} />
                        <Num label={82} w={96} />
                    </>
                )}
                {task === 'image-batch' && (
                    <>
                        <Select label={73} w={87} />
                        <Num label={48} w={96} />
                        <Num label={53} w={96} />
                        <Check w={100} />
                    </>
                )}
                {task === 'image-contact-sheet' && (
                    <>
                        <Num label={49} w={96} />
                        <Num label={69} w={96} />
                        <Check w={107} />
                        <Select label={68} w={85} />
                    </>
                )}
            </>
        );
        if (imageBatchTask(task)) {
            return (
                <div className={cn(FILE_WORKSPACE, 'sec-skeleton')} aria-label={label}>
                    <PanelShell
                        titleW={42}
                        settings={settings}
                        actions={
                            <>
                                <IconBtn quiet />
                                <Btn w={88} />
                            </>
                        }
                    >
                        <CenteredFileDropSkeleton />
                    </PanelShell>
                </div>
            );
        }
        const drop = (
            <FileDropSkeleton
                className=""
                hint={['zip-create', 'file-rename', 'file-duplicates'].includes(task)}
            />
        );
        return (
            <div className={cn(EVEN_SPLIT, 'sec-skeleton')} aria-label={label}>
                <PanelShell
                    titleW={73}
                    actions={
                        <>
                            {folderTask(task) && <Btn w={101} />}
                            <IconBtn />
                            {!configurable && task !== 'file-hex' && <Btn w={107} />}
                        </>
                    }
                >
                    <div className="grid gap-2 p-4 sm:grid-cols-[repeat(auto-fit,minmax(min(14rem,100%),1fr))]">
                        {drop}
                        {task === 'file-compare' && drop}
                    </div>
                </PanelShell>
                <PanelShell
                    titleW={
                        task.startsWith('zip-') && task !== 'zip-create'
                            ? 108
                            : task === 'file-rename'
                              ? 101
                              : 42
                    }
                    settings={settings}
                    actions={configurable && <Btn w={107} />}
                >
                    <EmptyState lines={1} />
                </PanelShell>
            </div>
        );
    }
    if (isCsvDataTask(task) || isStatsTask(task) || task === 'sample-mock-csv') {
        const csv = isCsvDataTask(task);
        const studio = task === 'csv-studio';
        const clean = task === 'csv-clean';
        const chart = task === 'csv-charts';
        const outputDelimiter =
            csv &&
            ![
                'csv-from-tsv',
                'csv-to-tsv',
                'csv-to-sql',
                'csv-analyze',
                'csv-missing',
                'csv-charts',
            ].includes(task);
        return (
            <div className={cn(EVEN_SPLIT, 'sec-skeleton')} aria-label={label}>
                <Editor
                    titleW={csv ? 64 : 78}
                    lines={[]}
                    importFile={csv}
                    settings={csv && task !== 'csv-from-tsv' && <Select label={82} w={103} />}
                    fill
                />
                <PanelShell
                    titleW={70}
                    actions={<SplitBtn />}
                    settings={
                        <>
                            {outputDelimiter && <Select label={94} w={88} />}
                            {studio && <Select label={29} w={78} />}
                            {(clean ||
                                task === 'csv-duplicates' ||
                                task === 'csv-split' ||
                                task === 'csv-merge') && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    {clean ? (
                                        <>
                                            <Check w={52} />
                                            <Check w={82} />
                                            <Select label={42} w={102} />
                                            <Num label={60} w={112} />
                                            <Select label={65} w={70} />
                                            <Check w={81} />
                                        </>
                                    ) : task === 'csv-duplicates' ? (
                                        <Check w={111} />
                                    ) : (
                                        <>
                                            <Select label={52} w={104} />
                                            <Num label={60} w={112} />
                                            <Num label={72} w={112} />
                                            <Check w={106} />
                                        </>
                                    )}
                                    {clean && <Check w={111} />}
                                </div>
                            )}
                            {task === 'csv-sort-filter' && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <Select label={42} w={120} />
                                    <Check w={66} />
                                    <Select label={70} w={98} />
                                    <Select label={34} w={88} />
                                    <Num label={30} w={112} />
                                    <Check w={69} />
                                </div>
                            )}
                            {(task === 'csv-analyze' || task === 'csv-missing') && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <Num label={92} w={112} />
                                </div>
                            )}
                            {chart && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <Select label={58} w={65} />
                                    <Select label={72} w={100} />
                                    <Select label={58} w={100} />
                                </div>
                            )}
                            {task === 'csv-to-sql' && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <Num label={67} w={112} />
                                    <Select label={42} w={106} />
                                    <Check w={71} />
                                    <Num label={102} w={81} />
                                    <Check w={153} />
                                    <Check w={101} />
                                </div>
                            )}
                            {task === 'sample-mock-csv' && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <Num label={30} w={80} />
                                    <Num label={30} w={80} />
                                    <Select label={52} w={80} />
                                </div>
                            )}
                            {task === 'stats-percentile' && (
                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                    <Num label={62} w={80} />
                                </div>
                            )}
                        </>
                    }
                >
                    {studio && (
                        <>
                            <div className={cn('flex h-9 items-center border-b px-4', LINE)}>
                                <TextLine w={48} />
                            </div>
                            <div className={cn('flex h-9 items-center border-b px-4', LINE)}>
                                <TextLine w={87} />
                            </div>
                        </>
                    )}
                    <EmptyState lines={1} />
                </PanelShell>
            </div>
        );
    }
    if (isPrivacyTask(task)) {
        if (isRandomTask(task) || task === 'keys-generate')
            return (
                <div className="sec-skeleton h-full min-h-[360px]" aria-label={label}>
                    <PanelShell
                        titleW={task === 'keys-generate' ? 54 : 43}
                        actions={
                            <>
                                <Btn w={84} />
                                <SplitBtn />
                            </>
                        }
                        settings={
                            <>
                                {' '}
                                {task === 'keys-generate' ? (
                                    <Select label={62} w={155} />
                                ) : (
                                    <Num label={48} w={86} />
                                )}
                                {task === 'random-key' && <Select label={65} w={106} />}
                                {task === 'random-string' && <Field />}
                            </>
                        }
                    >
                        <EmptyState lines={1} />
                    </PanelShell>
                </div>
            );
        const redact = task === 'image-redact' || task === 'pdf-redact';
        const locked = task.startsWith('aes-') || task.startsWith('pdf-');
        const permission = ['pdf-protect', 'pdf-restrict', 'pdf-change-password'].includes(task);
        const options = locked && (
            <div className="grid gap-3 p-4">
                <Field />
                {permission && (
                    <>
                        {task !== 'pdf-restrict' && <Field />}
                        <Field />
                        <div className="flex gap-3">
                            <Check w={35} />
                            <Check w={30} />
                            <Check w={32} />
                        </div>
                    </>
                )}
            </div>
        );
        if (redact || task.startsWith('pdf-')) {
            return (
                <div className={cn(FILE_WORKSPACE, 'sec-skeleton')} aria-label={label}>
                    <PanelShell
                        titleW={redact ? 49 : 40}
                        settings={task === 'image-redact' && <Select label={60} w={100} />}
                        actions={
                            <>
                                <IconBtn quiet />
                                {!redact && <Btn w={60} />}
                                <SplitBtn />
                            </>
                        }
                    >
                        {options}
                        <CenteredFileDropSkeleton />
                    </PanelShell>
                </div>
            );
        }
        return (
            <div className={cn(EVEN_SPLIT, 'sec-skeleton')} aria-label={label}>
                <PanelShell titleW={70} actions={<IconBtn />}>
                    <FileDropSkeleton hint={task !== 'inspect-file'} />
                    {options}
                    {task !== 'hash-file' && <Bar actions={<Btn w={82} />}>{null}</Bar>}
                </PanelShell>
                <PanelShell
                    titleW={48}
                    settings={task === 'hash-file' && <Select label={58} w={95} />}
                    actions={
                        <>
                            {task === 'hash-file' && <Btn w={79} />}
                            <SplitBtn />
                        </>
                    }
                >
                    {task === 'hash-file' && (
                        <div className={cn('grid gap-1.5 border-b px-4 py-3', LINE)}>
                            <TextLine w={128} />
                            <Field />
                        </div>
                    )}
                    <EmptyState lines={1} />
                </PanelShell>
            </div>
        );
    }
    if (isSocialTask(task)) {
        const slug = socialSlug(task);
        if (isSocialImage(slug)) {
            const photo = requiresPhoto(slug);
            const hasTypography = !photo || slug === 'meme' || slug === 'caption-image';
            const hasBackground = slug !== 'meme' && slug !== 'caption-image';
            const dimensions = SOCIAL_PRESETS[slug as PresetId] ?? SOCIAL_PRESETS['instagram-post'];
            const guides = 'safe' in dimensions || 'avatar' in dimensions;
            const presets = slug === 'image-maker' || slug === 'image-resizer';
            return (
                <div className={cn(FILE_WORKSPACE, 'sec-skeleton')} aria-label={label}>
                    <PanelShell
                        titleW={50}
                        settings={
                            <>
                                {presets && <Select label={62} w={125} />}
                                {guides && <Check w={98} />}
                            </>
                        }
                        actions={
                            <>
                                <Btn w={80} />
                                <Btn w={92} />
                                <SplitBtn />
                            </>
                        }
                    >
                        {photo ? (
                            <CenteredFileDropSkeleton />
                        ) : (
                            <div className={SOCIAL_STAGE}>
                                <div
                                    className={SOCIAL_FRAME}
                                    style={socialFrameSize(dimensions.width, dimensions.height)}
                                />
                                <div className={cn(SOCIAL_PREVIEW_META, 'min-h-4 items-center')}>
                                    <Bone w={91} h={8} />
                                    {guides && <Bone w="min(21rem, 100%)" h={8} />}
                                </div>
                            </div>
                        )}
                        {hasTypography && (
                            <div
                                className={cn(
                                    SOCIAL_FIELDS,
                                    photo
                                        ? slug === 'meme' && '@min-[36rem]/workspace:grid-cols-2'
                                        : SOCIAL_ARTWORK_FIELDS,
                                )}
                            >
                                {(photo ? (slug === 'meme' ? [52, 64] : [52]) : [58, 48, 37]).map(
                                    (width) => (
                                        <div key={width} className="grid gap-1.5">
                                            <span className="flex h-5 items-center">
                                                <Bone w={width} h={8} />
                                            </span>
                                            <div className={cn('h-10 rounded-lg border', LINE)} />
                                        </div>
                                    ),
                                )}
                            </div>
                        )}
                        <div
                            className={cn(
                                SOCIAL_SETTINGS,
                                hasTypography &&
                                    hasBackground &&
                                    '@min-[52rem]/workspace:grid-cols-2',
                                !hasTypography && 'pt-4',
                            )}
                        >
                            {[hasTypography && 75, hasBackground && 73]
                                .filter(Boolean)
                                .map((width) => (
                                    <div
                                        key={String(width)}
                                        className={cn(
                                            'flex h-[42px] items-center rounded-lg border px-3',
                                            LINE,
                                        )}
                                    >
                                        <Bone w={Number(width)} h={8} />
                                    </div>
                                ))}
                        </div>
                    </PanelShell>
                </div>
            );
        }
        const link = slug === 'utm' || slug === 'url-cleaner';
        return (
            <div
                className={cn(link ? FILE_WORKSPACE : SOCIAL_WRITING_LAYOUT, 'sec-skeleton')}
                aria-label={label}
            >
                {!link && (
                    <Editor titleW={86} lines={[]} fill importFile={false} className="min-h-0" />
                )}
                <PanelShell
                    titleW={slug === 'character-counter' ? 90 : 74}
                    actions={link && <IconBtn quiet />}
                    settings={
                        slug !== 'utm' &&
                        slug !== 'character-counter' && (
                            <>
                                {(slug === 'caption' || slug === 'line-breaks') && (
                                    <>
                                        <Check w={185} />
                                        <Check w={72} />
                                        <Check w={114} />
                                        <Check w={146} />
                                        <Select label={97} w={94} />
                                    </>
                                )}
                                {slug === 'thread' && (
                                    <>
                                        <Select label={48} w={122} />
                                        <Select label={65} w={68} />
                                    </>
                                )}
                                {slug === 'hashtags' && (
                                    <>
                                        <Select label={31} w={105} />
                                        <Num label={60} w={84} />
                                        <Check w={72} />
                                    </>
                                )}
                                {slug === 'url-cleaner' && (
                                    <>
                                        <Check w={156} />
                                        <Check w={118} />
                                    </>
                                )}
                            </>
                        )
                    }
                >
                    {link && (
                        <div className={cn('shrink-0 border-b', LINE)}>
                            <div className={SOCIAL_CAMPAIGN_FIELDS}>
                                {Array.from({ length: slug === 'utm' ? 4 : 1 }, (_, index) => (
                                    <div
                                        key={index}
                                        className={cn(
                                            'grid gap-1.5',
                                            index === 0 && 'col-span-full',
                                        )}
                                    >
                                        <span className="flex h-5 items-center">
                                            <Bone w={64} h={8} />
                                        </span>
                                        <div className={cn('h-10 rounded-lg border', LINE)} />
                                    </div>
                                ))}
                            </div>
                            {slug === 'utm' ? (
                                <div
                                    className={cn(
                                        'mx-4 mb-4 flex h-[42px] items-center rounded-lg border px-3',
                                        LINE,
                                    )}
                                >
                                    <Bone w={142} h={8} />
                                </div>
                            ) : null}
                        </div>
                    )}
                    <EmptyState lines={1} />
                </PanelShell>
            </div>
        );
    }
    if (isDesignTask(task)) {
        const spec = DESIGN_SPECS[designSlug(task)];
        const editor = spec.fields.some(({ kind }) => kind === 'multiline');
        const settings = spec.fields.filter(({ kind }) => kind !== 'multiline');
        const result = (
            <div className={SHELL}>
                <Bar
                    actions={
                        <>
                            <IconBtn />
                            <SplitBtn />
                        </>
                    }
                >
                    {spec.local && spec.local !== 'svg' && <Btn w={80} />}
                    {['contrast', 'gradient', 'background', 'mesh-gradient'].includes(
                        designSlug(task),
                    ) && <Btn w={116} />}
                    {settings
                        .slice(0, settings.length > 5 ? 4 : 5)
                        .map((field) =>
                            field.kind === 'choice' ? (
                                <Select key={field.key} label={60} w={82} />
                            ) : (
                                <Num key={field.key} label={60} w={84} />
                            ),
                        )}
                    {settings.length > 5 && <Btn w={115} />}
                </Bar>
                {spec.local === 'font' || spec.local === 'images' ? (
                    <FileDropSkeleton hint={spec.local === 'font'} />
                ) : spec.local && spec.local !== 'image' ? (
                    <EmptyState lines={1} />
                ) : (
                    <div className="p-4">
                        <div className="h-44 rounded-xl bg-slate-100 dark:bg-white/5" />
                    </div>
                )}
            </div>
        );
        return (
            <div className="sec-skeleton h-full" aria-label={label}>
                {editor ? (
                    <div
                        className={
                            designSlug(task) === 'code-image' ? SOCIAL_WRITING_LAYOUT : SPLIT
                        }
                    >
                        <Editor
                            titleW={92}
                            lines={[170, 115, 138]}
                            importFile={spec.local === 'svg'}
                        />
                        {result}
                    </div>
                ) : (
                    result
                )}
            </div>
        );
    }
    let page: ReactNode;
    switch (task) {
        case 'redact-text':
            page = (
                <div className={SPLIT}>
                    <Editor
                        titleW={76}
                        lines={[82]}
                        clearOnly
                        settings={
                            <>
                                <Select label={59} w={108} />
                                <Check w={106} />
                            </>
                        }
                    />
                    <PanelShell titleW={78}>
                        <EmptyState lines={1} phoneLines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'mail-analyze':
            page = (
                <div className={SPLIT}>
                    <Editor titleW={83} lines={[81]} clearOnly />
                    <PanelShell titleW={98}>
                        <EmptyState lines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'mail-read':
            page = (
                <div className={SPLIT}>
                    <PanelShell titleW={59} actions={<IconBtn quiet />}>
                        <FileDropSkeleton />
                    </PanelShell>
                    <PanelShell
                        titleW={57}
                        actions={
                            <>
                                <TabsSkeleton widths={[65, 43, 58]} />
                                <SplitBtn />
                            </>
                        }
                    >
                        <EmptyState lines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'html-jsx':
        case 'svg-css':
        case 'check-crc':
        case 'check-luhn':
            page = (
                <div className={SPLIT}>
                    <Editor
                        titleW={task === 'check-crc' ? 75 : task === 'check-luhn' ? 37 : 32}
                        lines={[task === 'check-crc' ? 50 : 35]}
                        clearOnly
                        importFile={task === 'check-crc' || task === 'svg-css'}
                        action={<Btn w={74} icon={false} />}
                        settings={
                            task === 'check-crc' ? (
                                <>
                                    <Select w={158} />
                                    <Select w={87} />
                                </>
                            ) : task === 'check-luhn' ? (
                                <Select label={34} w={157} />
                            ) : task === 'svg-css' ? (
                                <Check w={84} />
                            ) : (
                                <Check w={112} />
                            )
                        }
                    />
                    <PanelShell titleW={task === 'check-crc' ? 72 : task === 'html-jsx' ? 23 : 100}>
                        <EmptyState lines={1} phoneLines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'time-stopwatch':
            page = (
                <div className={cn(SHELL, 'flex-1')}>
                    <Bar>
                        <Btn w={127} icon={false} />
                        <Btn w={49} icon={false} />
                        <Btn w={44} icon={false} />
                        <Btn w={54} icon={false} />
                    </Bar>
                    <div className="flex h-[104px] items-center justify-center sm:h-[124px]">
                        <Bone w="11ch" h={32} className="font-mono text-4xl sm:text-6xl" />
                    </div>
                    <EmptyState lines={2} />
                </div>
            );
            break;
        case 'xml-inspect':
        case 'asn-inspect':
        case 'cert-details':
            page = (
                <div className={SPLIT}>
                    <Editor
                        titleW={task === 'cert-details' ? 125 : task === 'asn-inspect' ? 80 : 29}
                        lines={[82]}
                        clearOnly
                        importFile={task !== 'xml-inspect'}
                        action={<Btn w={66} icon={false} />}
                        settings={
                            task === 'xml-inspect' ? (
                                <>
                                    <Num label={34} w={160} />
                                    <Num label={73} w={144} />
                                </>
                            ) : task === 'asn-inspect' ? (
                                <Select label={42} w={66} />
                            ) : undefined
                        }
                    />
                    <PanelShell titleW={97}>
                        <EmptyState lines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'web-run-js':
            page = (
                <div className={SPLIT}>
                    <Editor
                        titleW={78}
                        lines={[70]}
                        clearOnly
                        action={
                            <>
                                <Btn w={51} />
                                <Btn w={49} />
                            </>
                        }
                    />
                    <PanelShell titleW={63}>
                        <EmptyState lines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'db-diagram-edit':
            page = (
                <div className={SPLIT}>
                    <Editor
                        titleW={40}
                        lines={[46]}
                        clearOnly
                        settings={<Select label={40} w={84} />}
                    />
                    <PanelShell
                        titleW={53}
                        actions={<SplitBtn />}
                        settings={
                            <>
                                <Btn w={77} />
                                <Btn w={89} />
                                <Select w={151} />
                            </>
                        }
                    >
                        <EmptyState lines={1} phoneLines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'mermaid-render':
            page = (
                <div className={SPLIT}>
                    <Editor titleW={65} lines={[72, 51]} clearOnly />
                    <PanelShell
                        titleW={105}
                        actions={<SplitBtn />}
                        settings={
                            <>
                                <Select w={105} />
                                <Btn w={82} />
                            </>
                        }
                    >
                        <EmptyState lines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'image-metadata-clean':
            page = (
                <div className={FILE_WORKSPACE}>
                    <PanelShell
                        titleW={62}
                        actions={
                            <>
                                <IconBtn quiet />
                                <Btn w={68} />
                                <Btn w={59} />
                                <IconBtn quiet />
                                <SplitBtn />
                            </>
                        }
                        settings={
                            <>
                                <Select label={36} w={136} />
                                <Check w={105} />
                                <Check w={98} />
                            </>
                        }
                    >
                        <CenteredFileDropSkeleton />
                    </PanelShell>
                </div>
            );
            break;
        case 'video-clean':
            page = (
                <div className={FILE_WORKSPACE}>
                    <PanelShell
                        titleW={62}
                        actions={
                            <>
                                <IconBtn quiet />
                                <Btn w={68} />
                                <Btn w={59} />
                                <IconBtn quiet />
                                <SplitBtn />
                            </>
                        }
                        settings={
                            <>
                                <Check w={72} />
                                <Check w={156} />
                                <Check w={68} />
                            </>
                        }
                    >
                        <CenteredFileDropSkeleton />
                    </PanelShell>
                </div>
            );
            break;
        case 'token-count':
            page = (
                <div className={SPLIT}>
                    <Editor
                        titleW={23}
                        lines={[62]}
                        clearOnly
                        action={<Btn w={112} />}
                        settings={
                            <>
                                <Num label={81} w={96} />
                                <Num label={87} w={96} />
                            </>
                        }
                    />
                    <PanelShell titleW={80} actions={<SplitBtn />}>
                        <EmptyState lines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'latex-compile':
            page = (
                <div className={FILE_WORKSPACE}>
                    <div data-workspace-panel className={DOCUMENT_EDITOR_HEIGHT}>
                        <Editor
                            titleW={78}
                            lines={[78]}
                            settings={<Select w={100} />}
                            importFile
                            action={<Btn w={92} />}
                            className="h-full rounded-none border-0 shadow-none"
                        />
                    </div>
                    <PanelShell titleW={78} actions={<SplitBtn />}>
                        <EmptyState lines={2} />
                    </PanelShell>
                </div>
            );
            break;
        case 'pdf-to-text':
        case 'image-to-ascii':
            page = (
                <div className={FILE_WORKSPACE}>
                    <PanelShell
                        titleW={task === 'pdf-to-text' ? 90 : 48}
                        actions={
                            <>
                                <IconBtn quiet />
                                <SplitBtn />
                            </>
                        }
                        settings={
                            task === 'image-to-ascii' && (
                                <>
                                    <Select w={99} />
                                    <Select w={94} />
                                    <Check w={52} />
                                </>
                            )
                        }
                    >
                        <CenteredFileDropSkeleton />
                    </PanelShell>
                </div>
            );
            break;
        case 'pdf-pages':
            page = (
                <div className={FILE_WORKSPACE}>
                    <PanelShell
                        titleW={50}
                        actions={
                            <>
                                <IconBtn quiet />
                                <SplitBtn />
                            </>
                        }
                        settings={<Select label={96} w={99} />}
                    >
                        <div className="flex min-h-64 flex-1 items-center">
                            <FileDropSkeleton className={WORKSPACE_DROP_ZONE} />
                        </div>
                    </PanelShell>
                </div>
            );
            break;
        case 'har-view':
            page = (
                <CardShell>
                    <Bar actions={<IconBtn quiet />}>
                        <Field className="min-w-0 flex-1 sm:max-w-xs" />
                    </Bar>
                    <FileDropSkeleton />
                </CardShell>
            );
            break;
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
        case 'ssh-generate':
            page = <SshSkeleton />;
            break;
        default:
            page = utilitySkeleton(task) ?? <EmptyState />;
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
 * The task bar in outline, by the same rules as TaskToolbar: one chip per task (the current one
 * tinted; no lone chip beside API; text only on phones), "More" while tasks are left for its menu,
 * Save · Share at the right, and on phones the dots button (or Save · Share on Share and Shortener).
 */
export function ToolbarSkeleton({ task, library }: { task: TaskId; library: boolean }) {
    const tool = toolOf(task);
    const single = isSingleTask(tool.id);
    if (single && !library) return null;
    const api = toolOrder(tool.id).find((id) => TASKS[id].slug === 'api');
    const chips = tool.quick.includes(task) || task === api ? tool.quick : [...tool.quick, task];
    const more = toolOrder(tool.id).some((id) => id !== api && !chips.includes(id));
    const lone =
        !single && !tool.compareTask && toolOrder(tool.id).filter((id) => id !== api).length === 1;
    const noChips = single || lone;
    const phoneButtons = tool.id === 'share' || tool.id === 'url-shortener';
    const quiet = (w: number, active = false) => (
        <span
            className={cn(
                '-ml-1 flex h-8 w-[34px] shrink-0 items-center gap-1.5 rounded-md px-2.5',
                w === 74 ? 'sm:w-[74px]' : 'sm:w-[60px]',
                active && 'bg-brand-50 dark:bg-brand-500/10',
            )}
        >
            <Bone w={14} h={14} className="rounded" />
            <Bone h={8} className="hidden flex-1 sm:block" />
        </span>
    );
    return (
        <div
            aria-hidden
            className={cn(
                'relative z-30 mx-(--page-gutter) mt-(--page-gutter) shrink-0 rounded-xl border bg-white dark:bg-zinc-900',
                LINE,
            )}
        >
            <div className="flex h-12 items-center gap-2 px-3 sm:gap-3 sm:px-4">
                {guideFor(task) && (
                    <>
                        {quiet(74)}
                        {api && quiet(60, task === api)}
                        {!noChips && (
                            <span className="h-5 w-px shrink-0 bg-slate-200 dark:bg-white/10" />
                        )}
                    </>
                )}
                {!noChips && (
                    <div className="flex min-w-0 items-center gap-1">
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
                                        <Bone w={14} h={14} className="rounded max-sm:hidden" />
                                        <Bone w={labelWidth(TASKS[id].label, active)} h={8} />
                                    </span>
                                );
                            })}
                        </div>
                        {more && (
                            <span className="flex h-8 w-[70px] shrink-0 items-center gap-1 rounded-lg border border-dashed border-slate-300 px-2.5 dark:border-white/15">
                                <Bone h={8} className="flex-1" />
                                <Bone w={10} h={6} />
                            </span>
                        )}
                    </div>
                )}
                {library ? (
                    <span
                        className={cn(
                            'ml-auto shrink-0 items-center gap-2',
                            phoneButtons ? 'flex' : 'hidden sm:flex',
                        )}
                    >
                        <Btn w={70} />
                        {task !== 'text-share' && <Btn w={75} />}
                    </span>
                ) : (
                    <span className="ml-auto hidden sm:block" />
                )}
                {/* Phones: the Actions menu's dots button */}
                {(library || tool.compareTask) && !phoneButtons && (
                    <span
                        className={cn(
                            'ml-auto flex size-8 shrink-0 items-center justify-center rounded-lg border sm:hidden',
                            LINE,
                        )}
                    >
                        <Bone w={3} h={12} />
                    </span>
                )}
                {tool.compareTask && (
                    <>
                        {library && (
                            <span className="hidden h-5 w-px shrink-0 bg-slate-200 sm:block dark:bg-white/10" />
                        )}
                        <span className="hidden h-8 w-[201px] shrink-0 items-center gap-0.5 rounded-lg bg-slate-100 p-0.5 sm:flex dark:bg-white/5">
                            <span className="h-7 w-[105px] rounded-md bg-white shadow-xs dark:bg-white/10" />
                            <span className="flex h-7 flex-1 items-center gap-1.5 px-2.5">
                                <Bone w={14} h={14} className="rounded" />
                                <Bone h={8} className="flex-1" />
                            </span>
                        </span>
                    </>
                )}
            </div>
        </div>
    );
}

/** The page area under the task bar (the same classes as the real one). */
export const MAIN = 'page-scroll min-h-0 flex-1 overflow-y-auto';

/** A security page while its code loads: the task bar and the page, both in outline. */
export function SecuritySkeleton({ task }: { task: TaskId }) {
    return (
        <>
            <LinkToolHero task={task} />
            <ToolbarSkeleton task={task} library={keepsInLibrary(task)} />
            <main id="main" className={MAIN}>
                <PageSkeleton task={task} label={TASKS[task].label} />
            </main>
            {hasLinkToolHero(task) && <SiteFooter />}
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
                    <IconBtn />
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

export type WorkKind =
    | 'files'
    | 'har'
    | 'image'
    | 'media'
    | 'hash'
    | 'verify'
    | 'keys'
    | 'report'
    | 'response'
    | 'http'
    | 'cors'
    | 'dns'
    | 'stun'
    | 'turn'
    | 'feed'
    | 'inbox'
    | 'lookup'
    | 'preview';

/* Network results, part for part: bands, dense rows, banners and tiles at the pages' sizes. */
const NBand = ({ w = 60 }: { w?: number }) => (
    <div
        className={cn(
            'flex h-10 shrink-0 items-center gap-3 border-y bg-slate-50 px-4 dark:bg-zinc-800/60',
            LINE,
        )}
    >
        <Bone w={w} h={8} />
        <Bone w={18} h={8} />
    </div>
);
const NRows = ({ n, cols = [48, 0] }: { n: number; cols?: number[] }) => (
    <div className="divide-y divide-slate-100 dark:divide-white/5">
        {Array.from({ length: n }, (_, i) => (
            <div key={i} className="flex h-[35px] items-center gap-3 px-4">
                {cols.map((w, j) => (
                    <Bone
                        key={j}
                        w={w || undefined}
                        h={8}
                        className={w ? undefined : i % 2 ? 'w-1/2' : 'w-2/3'}
                    />
                ))}
            </div>
        ))}
    </div>
);
const NBanner = () => (
    <div className="flex items-center gap-3 bg-slate-50 px-4 py-3 dark:bg-white/[0.03]">
        <span className="sk size-[22px] shrink-0 rounded-full" />
        <div className="grid gap-2">
            <Bone w={220} h={12} />
            <Bone w={300} h={8} />
        </div>
        <span className="sk ml-auto h-5 w-9 rounded-md" />
    </div>
);
const NTiles = ({ n }: { n: number }) => (
    <div
        className={cn(
            'grid grid-cols-2 gap-px border-y bg-slate-200 sm:grid-cols-4 dark:bg-white/10',
            LINE,
        )}
    >
        {Array.from({ length: n }, (_, i) => (
            <div key={i} className="grid gap-2 bg-white px-4 py-3 dark:bg-zinc-900">
                <Bone w={44} h={8} />
                <Bone w={64} h={12} />
            </div>
        ))}
    </div>
);

function networkWork(kind: WorkKind): ReactNode {
    switch (kind) {
        case 'http':
            // Status, time and size; the Body / Headers switch; the body
            return (
                <>
                    <div className={cn('flex h-[45px] items-center gap-3 border-b px-4', LINE)}>
                        <span className="sk h-5 w-14 rounded-md" />
                        <Bone w={44} h={8} />
                        <Bone w={40} h={8} />
                        <span className="ml-auto flex gap-1.5">
                            <span className="sk h-7 w-12 rounded-full" />
                            <span className="sk h-7 w-20 rounded-full" />
                        </span>
                    </div>
                    <div className="grid content-start gap-2.5 p-4">
                        {[30, 55, 70, 45, 62, 25].map((w, i) => (
                            <Bone key={i} h={8} w={`${w}%`} />
                        ))}
                    </div>
                </>
            );
        case 'cors':
            return (
                <>
                    <NBanner />
                    <NRows n={7} cols={[90, 140, 0, 16]} />
                    <NBand w={90} />
                    <div className="grid gap-2 p-4 sm:grid-cols-2">
                        {[0, 1].map((c) => (
                            <div key={c} className="grid gap-2">
                                {[70, 55, 80, 60].map((w, i) => (
                                    <Bone key={i} h={8} w={`${w}%`} />
                                ))}
                            </div>
                        ))}
                    </div>
                </>
            );
        case 'dns':
            // What the records say, beside every record
            return (
                <div className="grid min-h-0 flex-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
                    <div className={cn('border-b lg:border-r lg:border-b-0', LINE)}>
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div
                                key={i}
                                className="grid gap-2 border-b border-slate-100 px-4 py-3 dark:border-white/5"
                            >
                                <Bone w={70} h={8} />
                                <Bone w={140} h={11} />
                                <Bone w={200} h={8} />
                            </div>
                        ))}
                    </div>
                    <div>
                        <div className={cn('flex gap-1.5 border-b px-4 py-2', LINE)}>
                            {[52, 40, 44, 52, 44].map((w, i) => (
                                <span
                                    key={i}
                                    className="sk h-7 rounded-full"
                                    style={{ width: w }}
                                />
                            ))}
                        </div>
                        <NRows n={10} cols={[32, 0, 28]} />
                    </div>
                </div>
            );
        case 'lookup':
            // Facts on the left, banded lists on the right (SSL/TLS, WHOIS, sitemaps)
            return (
                <div className="grid min-h-0 flex-1 lg:grid-cols-[22rem_minmax(0,1fr)]">
                    <div className={cn('border-b lg:border-r lg:border-b-0', LINE)}>
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div
                                key={i}
                                className="grid gap-2 border-b border-slate-100 px-4 py-3 dark:border-white/5"
                            >
                                <Bone w={70} h={8} />
                                <Bone w={140} h={11} />
                                <Bone w={200} h={8} />
                            </div>
                        ))}
                    </div>
                    <div>
                        <NBand w={90} />
                        <NRows n={5} cols={[0]} />
                        <NBand w={90} />
                        <NRows n={4} cols={[0]} />
                    </div>
                </div>
            );
        case 'preview':
            // App previews on the left, the checklist on the right
            return (
                <div className="grid min-h-0 flex-1 lg:grid-cols-[minmax(0,1fr)_24rem]">
                    <div className="grid content-start gap-5 p-4 xl:grid-cols-2">
                        {[0, 1].map((i) => (
                            <div key={i} className="grid gap-1.5">
                                <Bone w={50} h={8} />
                                <div className={cn('overflow-hidden rounded-xl border', LINE)}>
                                    <span className="sk block aspect-[1.91/1] w-full rounded-none" />
                                    <div className="grid gap-2 px-3 py-2">
                                        <Bone w={80} h={8} />
                                        <Bone w={200} h={10} />
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                    <div className={cn('border-t lg:border-t-0 lg:border-l', LINE)}>
                        <NBand w={60} />
                        {[0, 1, 2, 3, 4].map((i) => (
                            <div
                                key={i}
                                className="grid gap-2 border-b border-slate-100 px-4 py-3 dark:border-white/5"
                            >
                                <Bone w={60} h={8} />
                                <Bone w={180} h={10} />
                            </div>
                        ))}
                    </div>
                </div>
            );
        case 'stun':
            return (
                <>
                    <NBand w={56} />
                    <NRows n={8} cols={[8, 0, 80, 64]} />
                    <NBanner />
                    <NBand w={90} />
                    <NRows n={3} cols={[48, 0, 28]} />
                </>
            );
        case 'turn':
            return (
                <>
                    <NBanner />
                    <div className={cn('grid border-b sm:grid-cols-3', LINE)}>
                        {[0, 1, 2].map((i) => (
                            <div
                                key={i}
                                className={cn(
                                    'flex items-start gap-3 px-4 py-3',
                                    i < 2 && 'sm:border-r',
                                    LINE,
                                )}
                            >
                                <span className="sk size-6 shrink-0 rounded-full" />
                                <div className="grid gap-2">
                                    <Bone w={90} h={10} />
                                    <Bone w={150} h={8} />
                                </div>
                            </div>
                        ))}
                    </div>
                    <NBand w={90} />
                    <NRows n={4} cols={[48, 0, 28]} />
                </>
            );
        case 'feed':
            // Header, four numbers, activity and health, then items by day
            return (
                <>
                    <div className="flex items-start gap-3 px-4 py-3">
                        <span className="sk size-10 shrink-0 rounded-md" />
                        <div className="grid gap-2">
                            <Bone w={140} h={12} />
                            <Bone w={220} h={8} />
                            <Bone w={110} h={8} />
                        </div>
                    </div>
                    <NTiles n={4} />
                    <div className={cn('grid gap-4 border-b px-4 py-3 sm:grid-cols-2', LINE)}>
                        <div className="flex h-[92px] items-end gap-1">
                            {[3, 20, 45, 30, 60, 10, 50, 70, 35, 55, 25, 80, 40, 65].map((h, i) => (
                                <span
                                    key={i}
                                    className="sk flex-1 rounded-t-sm rounded-b-none"
                                    style={{ height: `${h}%` }}
                                />
                            ))}
                        </div>
                        <div className="grid grid-cols-3 content-start gap-2">
                            {Array.from({ length: 9 }, (_, i) => (
                                <Bone key={i} h={8} className="w-4/5" />
                            ))}
                        </div>
                    </div>
                    <NBand w={70} />
                    <NRows n={5} cols={[32, 0]} />
                </>
            );
        case 'inbox':
            return <NRows n={4} cols={[36, 0, 40]} />;
        default:
            return null;
    }
}

/** The result being worked out, in outline, with what is happening for screen readers. */
export function WorkSkeleton({
    kind,
    label,
    image,
}: {
    kind: WorkKind;
    label: string;
    image?: { width: number; height: number };
}) {
    let shape: ReactNode;
    switch (kind) {
        case 'files':
            shape = <NRows n={4} cols={[24, 0, 72]} />;
            break;
        case 'media':
            shape = (
                <div className="grid gap-4 p-4">
                    <Bone w={150} h={20} />
                    {image ? (
                        <div
                            className="sk max-h-[48vh] rounded-lg"
                            style={{ aspectRatio: image.width / image.height }}
                        />
                    ) : (
                        <div className="sk h-[54px] rounded-full" />
                    )}
                </div>
            );
            break;
        case 'image': {
            const { width, height } = image ?? { width: 352, height: 352 };
            const ratio = width / height;
            shape = (
                <div className="grid min-h-40 flex-1 place-items-center p-4">
                    <div
                        className="sk rounded-lg"
                        style={{
                            aspectRatio: ratio,
                            width: `min(100%, ${width}px, ${65 * ratio}vh)`,
                        }}
                    />
                </div>
            );
            break;
        }
        case 'hash':
            shape = <ValueRow labelW={92} detailW={120} lines={[100, 38]} buttons={<IconBtn />} />;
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
        case 'har':
            shape = <NRows n={7} cols={[42, 30, 0, 60]} />;
            break;
        case 'response':
            // The API's reply: its heading and Copy, then the JSON block
            shape = (
                <div className="grid content-start gap-3 p-4">
                    <div className="flex items-center justify-between">
                        <Bone w={64} h={10} />
                        <IconBtn />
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
        default:
            shape = networkWork(kind);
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
