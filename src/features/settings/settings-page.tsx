import { AI_USES, aiUsesOf, type AiTask } from '@/features/ai/ai-tasks';
import {
    AiBrain01Icon,
    AiChat02Icon,
    Delete02Icon,
    Download04Icon,
    BackgroundIcon,
    BlurIcon,
    FaceIdIcon,
    ImageUpscaleIcon,
    Mic01Icon,
    TranslateIcon,
    ScanImageIcon,
    DocumentValidationIcon,
    Settings02Icon,
    SparklesIcon,
    SpeechToTextIcon,
    ChartBarLineIcon,
    KeyboardIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import {
    Fragment,
    type ReactNode,
    useEffect,
    useReducer,
    useState,
    useSyncExternalStore,
} from 'react';
import { Link } from '@tanstack/react-router';

import { taskLink } from '@/features/json/tasks/registry';
import { toast } from 'sonner';

import { useSingleKeys } from '@/components/layout/shortcuts';
import { SiteFooter } from '@/components/layout/site-footer';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { clearLearnt, learningOn, learntCount, setLearning } from '@/features/ai/learnt-picks';
import { runtimeBytes } from '@/features/ai/model-cache';
import {
    checkModel,
    ensureModel,
    MODEL_IDS,
    MODELS,
    type ModelId,
    modelBytes,
    onDevice,
    removeModel,
    useModels,
} from '@/features/ai/models';
import {
    checkSearchModel,
    downloadSearchModel,
    type ModelStatus,
    removeSearchModel,
    SEARCH_MODEL,
    SEARCH_MODEL_MB,
    searchModelBytes,
    useSearchModel,
} from '@/features/ai/semantic-search';
import { LicenseWarning } from '@/features/ai/model-download';
import { useModelUsage } from '@/features/ai/model-usage';
import { type StatsModel, TOKEN_MODELS, totals, useModelStats } from '@/features/ai/model-stats';
import { Section } from '@/features/api/components/api-keys-page';
import { EmptyArt, PageHero } from '@/features/api/components/page-art';
import { ago } from '@/features/library/format';
import { transferText, useTransferRate } from '@/hooks/use-transfer';
import { cn } from '@/lib/utils';

const mb = (bytes: number) =>
    bytes >= 1e9
        ? `${(bytes / 1e9).toFixed(1)} GB`
        : `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;

const BADGE: Partial<
    Record<ModelStatus, { tone: 'neutral' | 'brand' | 'amber' | 'rose'; label: string }>
> = {
    absent: { tone: 'neutral', label: 'Not downloaded' },
    downloading: { tone: 'amber', label: 'Downloading' },
    preparing: { tone: 'amber', label: 'Getting ready' },
    error: { tone: 'rose', label: 'Download stopped' },
    unsupported: { tone: 'neutral', label: 'Not available' },
};

export const MODEL_ICONS: Record<StatsModel, IconSvgElement> = {
    search: SparklesIcon,
    face: FaceIdIcon,
    ocr: ScanImageIcon,
    ocria: DocumentValidationIcon,
    cutout: BackgroundIcon,
    depth: BlurIcon,
    upscale: ImageUpscaleIcon,
    speech: SpeechToTextIcon,
    voice: Mic01Icon,
    translate: TranslateIcon,
};

/** /settings: choices that belong to this browser. For now, the on-device AI models. */
export function SettingsPage() {
    const search = useSearchModel();
    const models = useModels((s) => s.models);
    const sizes = useSizes();
    return (
        <main id="main" className="page-scroll min-h-0 flex-1 overflow-y-auto">
            <div data-enter-group>
                <PageHero
                    title="Settings"
                    lede="Choices for this browser. AI models run on this device; what you type never leaves it."
                    art={<EmptyArt icon={Settings02Icon} />}
                />
                <Section
                    title="On-device AI models"
                    icon={AiBrain01Icon}
                    aside={<ModelsTotal sizes={sizes} />}
                >
                    <ul className="sec-cascade grid min-w-0 gap-3">
                        <ModelRow
                            name="Search by meaning"
                            about="Find tools and Library items, and group text, by meaning"
                            model={SEARCH_MODEL.split('/').pop()!}
                            icon={SparklesIcon}
                            stats="search"
                            state={search}
                            bytes={sizes?.search}
                            sizeMb={SEARCH_MODEL_MB}
                            uses={aiUsesOf('search')}
                            onDownload={downloadSearchModel}
                            onRemove={async () => {
                                await removeSearchModel();
                                useModelUsage.getState().reset();
                            }}
                            cancellable
                        >
                            <UsageStats />
                        </ModelRow>
                        {MODEL_IDS.map((id) => (
                            <ModelRow
                                key={id}
                                name={MODELS[id].name}
                                about={MODELS[id].about}
                                model={MODELS[id].credit}
                                icon={MODEL_ICONS[id]}
                                stats={id}
                                state={models[id]}
                                bytes={sizes?.[id]}
                                sizeMb={MODELS[id].mb}
                                uses={aiUsesOf(id)}
                                onDownload={() => void ensureModel(id).catch(() => {})}
                                onRemove={() => removeModel(id)}
                                cancellable={MODELS[id].kind === 'transformers'}
                            />
                        ))}
                    </ul>
                    {!!sizes?.runtime && (
                        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                            The total also counts {mb(sizes.runtime)} of engine files most models
                            share. They download with the first model and are removed with the last.
                        </p>
                    )}
                </Section>
                <LearntPicks />
                <KeyboardSettings />
            </div>
            <SiteFooter withinPage className="pt-6" />
        </main>
    );
}

/** Keyboard shortcuts: the single keys (D, L, H, [) can be turned off. */
function KeyboardSettings() {
    const [on, setOn] = useSingleKeys();
    return (
        <Section title="Keyboard shortcuts" icon={KeyboardIcon}>
            <label className="flex items-start gap-3">
                <span className="grid flex-1 gap-0.5">
                    <b className="text-[13px] font-semibold">Single-key shortcuts</b>
                    <span className="text-[12.5px] text-subtle">
                        D, L, H and [ work when you’re not typing. Turn off if you use speech input
                        or press keys by accident.
                    </span>
                </span>
                <Switch checked={on} onCheckedChange={setOn} aria-label="Single-key shortcuts" />
            </label>
        </Section>
    );
}

const noop = () => () => {};

/** Where a model works outside the tool pages (AI_USES lists those): search and the chat. */
const APP_USES: Partial<Record<StatsModel, string[]>> = {
    search: ['Search (⌘K)', 'AI Workspace'],
    voice: ['Search (⌘K)', 'AI Workspace'],
    translate: ['AI Workspace'],
};

/** The AI Workspace learning from this browser's own picks: the switch, and Clear with the count. */
function LearntPicks() {
    // Read from localStorage on each render (bump re-renders); the server render shows skeletons
    const [, bump] = useReducer((n: number) => n + 1, 0);
    const read = useSyncExternalStore(
        noop,
        () => `${learningOn() ? 1 : 0}:${learntCount()}`,
        () => '',
    );
    const state = read ? { on: read[0] === '1', count: Number(read.slice(2)) } : undefined;
    const toggle = () => {
        setLearning(!state?.on);
        bump();
    };
    const clear = () => {
        clearLearnt();
        bump();
        toast.success('Cleared what the AI Workspace learnt');
    };
    return (
        <Section title="AI Workspace" icon={AiChat02Icon} className="mt-3">
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-2">
                <button
                    type="button"
                    role="switch"
                    aria-checked={state?.on ?? true}
                    disabled={!state}
                    onClick={toggle}
                    className="group flex min-w-0 flex-1 basis-64 cursor-pointer items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-brand-500 disabled:cursor-default"
                >
                    <span
                        aria-hidden="true"
                        className="relative h-5 w-9 shrink-0 rounded-full bg-slate-300 transition-colors group-aria-checked:bg-brand-600 dark:bg-white/15 dark:group-aria-checked:bg-brand-500"
                    >
                        <span className="absolute top-0.5 left-0.5 size-4 rounded-full bg-white shadow-xs transition-transform group-aria-checked:translate-x-4" />
                    </span>
                    <span className="min-w-0">
                        <span className="block text-sm font-medium text-slate-900 dark:text-white">
                            Learn from my choices in the AI Workspace
                        </span>
                        <span className="block text-xs text-slate-600 dark:text-slate-300">
                            When you pick another tool than the one proposed, a similar request puts
                            it first next time. Only the request words are kept, on this device.
                        </span>
                    </span>
                </button>
                {state ? (
                    <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0"
                        disabled={!state.count}
                        onClick={clear}
                    >
                        <HugeiconsIcon icon={Delete02Icon} />
                        Clear what the AI Workspace learnt
                        <span
                            key={state.count}
                            className="sec-swap tabular-nums text-slate-500 dark:text-slate-400"
                        >
                            ({state.count})
                        </span>
                    </Button>
                ) : (
                    <span className="sk h-8 w-64 shrink-0 rounded-lg" />
                )}
            </div>
        </Section>
    );
}

type Sizes = Record<ModelId | 'search' | 'runtime', number | null>;

/** Each model's bytes on this device (null when it isn't here), measured again when one changes; undefined while measuring. */
function useSizes(): Sizes | undefined {
    const search = useSearchModel((s) => s.status);
    const models = useModels((s) => s.models);
    const statuses = [search, ...MODEL_IDS.map((id) => models[id].status)];
    const key = statuses.join();
    const [sizes, setSizes] = useState<{ key: string; sizes: Sizes }>();
    useEffect(() => {
        void checkSearchModel({ warm: false });
        MODEL_IDS.forEach((id) => void checkModel(id));
    }, []);
    useEffect(() => {
        if (statuses.some((s) => s === 'unknown' || s === 'downloading' || s === 'preparing'))
            return;
        let live = true;
        void (async () => {
            const out = {
                search: onDevice(search) ? await searchModelBytes() : null,
                runtime: (await runtimeBytes()) || null,
            } as Sizes;
            for (const id of MODEL_IDS)
                out[id] = onDevice(models[id].status) ? await modelBytes(id) : null;
            if (live) setSizes({ key, sizes: out });
        })();
        return () => {
            live = false;
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- key stands for the statuses
    }, [key]);
    return sizes?.key === key ? sizes.sizes : undefined;
}

/** Header total: how many models are here, the space they take with the shared runtime, of what the browser allows. */
function ModelsTotal({ sizes }: { sizes?: Sizes }) {
    const [quota, setQuota] = useState<number>();
    useEffect(() => {
        void navigator.storage?.estimate?.().then((e) => setQuota(e.quota));
    }, []);
    if (!sizes) return <span className="sk block h-4 w-24 rounded-full" />;
    const models = (['search', ...MODEL_IDS] as const).map((id) => sizes[id]);
    const here = models.filter((s): s is number => s != null);
    const total = here.reduce((a, b) => a + b, 0) + (sizes.runtime ?? 0);
    return (
        <span
            key={total}
            className="sec-swap text-xs whitespace-nowrap text-slate-500 tabular-nums dark:text-slate-400"
        >
            {here.length ? (
                <>
                    <span className="max-sm:hidden">
                        {here.length} of {models.length} downloaded ·{' '}
                    </span>
                    <b className="font-semibold text-slate-900 dark:text-white">{mb(total)}</b>
                    {!!quota && (
                        <span title="The space this browser lets the site use">
                            {' '}
                            of {mb(quota)}
                        </span>
                    )}
                </>
            ) : (
                'None downloaded'
            )}
        </span>
    );
}

/** One model: what it does, its status and size, Download or Remove, and anything it reports (children). */
const USE_LINK = 'font-medium text-brand-700 hover:underline dark:text-brand-300';
const TAG =
    'rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300';
/** Pages named before "+N more". */
const USES_SHOWN = 3;

function ModelRow({
    name,
    about,
    model,
    icon,
    state: { status, progress },
    bytes,
    sizeMb,
    uses,
    onDownload,
    onRemove,
    cancellable = false,
    stats,
    children,
}: {
    /** Its usage page and counts. */
    stats: StatsModel;
    name: string;
    about: string;
    model: string;
    icon: IconSvgElement;
    state: { status: ModelStatus; progress: number };
    bytes: number | null | undefined;
    sizeMb: number;
    /** The pages this model works on. */
    uses: AiTask[];
    onDownload: () => void;
    onRemove: () => Promise<void>;
    /** Remove also stops a download in progress. */
    cancellable?: boolean;
    children?: ReactNode;
}) {
    const here = onDevice(status);
    const busy = status === 'downloading' || status === 'preparing';
    const [allUses, setAllUses] = useState(false);
    const rate = useTransferRate(status === 'downloading' ? progress : undefined, sizeMb * 1e6);
    const pct = Math.round(progress * 100);
    const badge = BADGE[status];
    const remove = async () => {
        await onRemove();
        toast.success(`Removed ${name.toLowerCase()} from this device`);
    };
    const size =
        status === 'unsupported'
            ? 'Can’t run in this browser'
            : here && bytes != null
              ? mb(bytes)
              : `${sizeMb} MB`;

    const places = [
        ...(APP_USES[stats] ?? []).map((place) =>
            place === 'AI Workspace' ? (
                <Link key={place} to="/ai-workspace" className={USE_LINK}>
                    {place}
                </Link>
            ) : (
                <span key={place} className="font-medium text-slate-800 dark:text-slate-100">
                    {place}
                </span>
            ),
        ),
        ...uses.map((task) => (
            <Link key={task} {...taskLink(task)} className={USE_LINK}>
                {AI_USES[task].name}
            </Link>
        )),
    ];
    const shown = allUses ? places : places.slice(0, USES_SHOWN);

    return (
        <li className="min-w-0 rounded-lg border border-slate-200 p-3 sm:p-4 dark:border-white/10">
            <div className="flex min-w-0 items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                    <HugeiconsIcon icon={icon} size={18} className="nudge" />
                </span>
                <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                            {name}
                        </h3>
                        {badge ? (
                            <Badge tone={badge.tone} outlined dot className="sec-swap" key={status}>
                                {badge.label}
                            </Badge>
                        ) : (
                            status === 'unknown' && <span className="sk h-5 w-24 rounded-full" />
                        )}
                    </div>
                    <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{about}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                        <span className={TAG}>{size}</span>
                        <span className={cn(TAG, 'font-mono')}>{model}</span>
                    </div>
                </div>
                {/* Phones keep the buttons beside the text, as icons */}
                <div className="flex shrink-0 gap-2">
                    <Button asChild variant="outline" size="sm" className="max-sm:w-8 max-sm:px-0">
                        <Link
                            to="/settings/models/$model"
                            params={{ model: stats }}
                            aria-label={`${name} stats`}
                        >
                            <HugeiconsIcon icon={ChartBarLineIcon} />
                            <span className="max-sm:hidden">Stats</span>
                        </Link>
                    </Button>
                    {status === 'unknown' ? (
                        <span className="sk size-8 shrink-0 rounded-lg sm:w-24" />
                    ) : here || (busy && cancellable) ? (
                        <Button
                            variant="outline"
                            size="sm"
                            className="shrink-0 max-sm:w-8 max-sm:px-0"
                            aria-label={busy ? 'Cancel download' : `Remove ${name.toLowerCase()}`}
                            onClick={() => void remove()}
                        >
                            <HugeiconsIcon icon={Delete02Icon} />
                            <span className="max-sm:hidden">{busy ? 'Cancel' : 'Remove'}</span>
                        </Button>
                    ) : status === 'unsupported' || busy ? null : (
                        <Button
                            variant="primary"
                            size="sm"
                            className="shrink-0 max-sm:w-8 max-sm:px-0"
                            aria-label={
                                status === 'error'
                                    ? 'Try the download again'
                                    : `Download ${name.toLowerCase()}`
                            }
                            onClick={onDownload}
                        >
                            <HugeiconsIcon icon={Download04Icon} />
                            <span className="max-sm:hidden">
                                {status === 'error' ? 'Try again' : 'Download'}
                            </span>
                        </Button>
                    )}
                </div>
            </div>
            {stats !== 'search' && <LicenseWarning id={stats} className="mt-3" />}
            {busy && (
                <div className="mt-3 grid gap-1.5">
                    <span
                        role="progressbar"
                        aria-label={name}
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
                    >
                        <span
                            className="block h-full rounded-full bg-brand-500 transition-[width] duration-300"
                            style={{ width: `${pct}%` }}
                        />
                    </span>
                    {status === 'downloading' && (
                        <p className="flex flex-wrap justify-between gap-x-3 text-xs text-slate-500 tabular-nums dark:text-slate-400">
                            <span>Downloading · {pct}%</span>
                            <span>{transferText(progress, sizeMb * 1e6, rate)}</span>
                        </p>
                    )}
                </div>
            )}
            <div className="mt-3 flex flex-wrap items-start justify-between gap-x-6 gap-y-2 border-t border-slate-100 pt-3 text-xs text-slate-500 dark:border-white/5 dark:text-slate-400">
                <p className="min-w-0 flex-1 basis-64">
                    Used in{' '}
                    {shown.map((place, i) => (
                        <Fragment key={i}>
                            {i > 0 && ', '}
                            {place}
                        </Fragment>
                    ))}
                    {places.length > USES_SHOWN && (
                        <>
                            {' '}
                            <button
                                type="button"
                                className="font-medium text-slate-700 underline-offset-2 hover:underline dark:text-slate-200"
                                aria-expanded={allUses}
                                onClick={() => setAllUses(!allUses)}
                            >
                                {allUses ? 'Show less' : `+${places.length - USES_SHOWN} more`}
                            </button>
                        </>
                    )}
                </p>
                <div className="grid justify-items-start gap-1 sm:justify-items-end">
                    {here && children}
                    <UseLine model={stats} />
                </div>
            </div>
        </li>
    );
}

/**
 * What the model has done here, so keeping its megabytes is an informed choice: the share of
 * searches only it could answer, as a bar, then tools opened and when it last ran.
 */
function UsageStats() {
    const { total: counted, searches, opened, lastUsed } = useModelUsage();
    if (!lastUsed)
        return <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">Not used yet</p>;
    const total = Math.max(counted, searches); // counts kept before searches were totalled
    const share = total ? searches / total : 0;
    const pct = Math.round(share * 100);
    return (
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
            <span title="Searches that matched no tool name, where only this model found the tools">
                Answered{' '}
                <b
                    key={`s${searches}`}
                    className="sec-swap font-semibold text-slate-900 dark:text-white"
                >
                    {searches}
                </b>{' '}
                of {total} {total === 1 ? 'search' : 'searches'}
            </span>
            <span
                role="progressbar"
                aria-label="Share of searches it answered"
                aria-valuenow={pct}
                aria-valuemin={0}
                aria-valuemax={100}
                className="block h-1.5 w-20 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
            >
                <span
                    className="block h-full rounded-full bg-brand-500 transition-[width] duration-500"
                    style={{ width: `${pct}%` }}
                />
            </span>
            <span className="font-medium text-slate-700 tabular-nums dark:text-slate-200">
                {pct}%
            </span>
            <span>
                ·{' '}
                <b
                    key={`o${opened}`}
                    className="sec-swap font-semibold text-slate-900 dark:text-white"
                >
                    {opened}
                </b>{' '}
                opened · used {ago(lastUsed)}
            </span>
        </div>
    );
}

/** Runs and tokens so far, from the model's stats. */
const compact = (n: number) =>
    n < 10_000
        ? n.toLocaleString()
        : Intl.NumberFormat(undefined, { notation: 'compact' }).format(n);

function UseLine({ model }: { model: StatsModel }) {
    const stats = useModelStats((s) => s.models[model]);
    if (!stats) return <p>Not used yet</p>;
    const t = totals(stats);
    return (
        <p title={`${t.runs.toLocaleString()} runs, ${t.tokens.toLocaleString()} tokens`}>
            <b className="font-semibold text-slate-900 tabular-nums dark:text-white">
                {compact(t.runs)}
            </b>{' '}
            run{t.runs === 1 ? '' : 's'}
            {TOKEN_MODELS.includes(model) && (
                <>
                    {' · '}
                    <b className="font-semibold text-slate-900 tabular-nums dark:text-white">
                        {compact(t.tokens)}
                    </b>{' '}
                    tokens
                </>
            )}{' '}
            · used {ago(stats.last)}
        </p>
    );
}
