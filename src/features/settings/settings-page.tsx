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
    Settings02Icon,
    SparklesIcon,
    SpeechToTextIcon,
    ChartBarLineIcon,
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

import { SiteFooter } from '@/components/layout/site-footer';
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
import { useModelUsage } from '@/features/ai/model-usage';
import { type StatsModel, TOKEN_MODELS, totals, useModelStats } from '@/features/ai/model-stats';
import { Section } from '@/features/api/components/api-keys-page';
import { EmptyArt, PageHero } from '@/features/api/components/page-art';
import { ago } from '@/features/library/format';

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
            </div>
            <SiteFooter withinPage className="pt-6" />
        </main>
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

    return (
        <li className="flex min-w-0 items-center gap-3 rounded-lg border border-slate-200 p-3 dark:border-white/10">
            <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                <HugeiconsIcon icon={icon} size={18} className="nudge" />
            </span>
            <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{name}</h3>
                    <span className="text-xs text-slate-500 dark:text-slate-400">{model}</span>
                    {badge ? (
                        <Badge tone={badge.tone} outlined dot className="sec-swap" key={status}>
                            {badge.label}
                        </Badge>
                    ) : (
                        status === 'unknown' && <span className="sk h-5 w-24 rounded-full" />
                    )}
                </div>
                <p className="mt-0.5 text-xs text-slate-600 sm:truncate dark:text-slate-300">
                    {about} · {size}
                </p>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                    Used in{' '}
                    {APP_USES[stats]?.map((place, i) => (
                        <Fragment key={place}>
                            {i > 0 && ', '}
                            {place === 'AI Workspace' ? (
                                <Link
                                    to="/ai-workspace"
                                    className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                                >
                                    {place}
                                </Link>
                            ) : (
                                <span className="font-medium text-slate-800 dark:text-slate-100">
                                    {place}
                                </span>
                            )}
                        </Fragment>
                    ))}
                    {uses.map((task, i) => (
                        <Fragment key={task}>
                            {(i > 0 || !!APP_USES[stats]) && ', '}
                            <Link
                                {...taskLink(task)}
                                className="font-medium text-brand-700 hover:underline dark:text-brand-300"
                            >
                                {AI_USES[task].name}
                            </Link>
                        </Fragment>
                    ))}
                </p>
                {here && children}
                <UseLine model={stats} />
                {busy && (
                    <span
                        role="progressbar"
                        aria-label={name}
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-2 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
                    >
                        <span
                            className="block h-full rounded-full bg-brand-500 transition-[width] duration-300"
                            style={{ width: `${pct}%` }}
                        />
                    </span>
                )}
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
function UseLine({ model }: { model: StatsModel }) {
    const stats = useModelStats((s) => s.models[model]);
    if (!stats) return null;
    const t = totals(stats);
    return (
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            <b className="font-semibold text-slate-900 tabular-nums dark:text-white">
                {t.runs.toLocaleString()}
            </b>{' '}
            run{t.runs === 1 ? '' : 's'}
            {TOKEN_MODELS.includes(model) && (
                <>
                    {' · '}
                    <b className="font-semibold text-slate-900 tabular-nums dark:text-white">
                        {t.tokens.toLocaleString()}
                    </b>{' '}
                    tokens
                </>
            )}{' '}
            · used {ago(stats.last)}
        </p>
    );
}
