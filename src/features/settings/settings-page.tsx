import { PAGE_LINKS, PROJECT_LINKS } from '@/components/layout/site-links';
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
    Sun03Icon,
    SourceCodeIcon,
    DatabaseIcon,
    Key01Icon,
    InformationCircleIcon,
    Search01Icon,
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
import { ago } from '@/features/library/format';
import { transferText, useTransferRate } from '@/hooks/use-transfer';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/ui/segmented';
import { NoMatches } from '@/features/json/components/result/states';
import { TextBox } from '@/features/utilities/components/kit';
import { usePreference, useUtilityPreferences } from '@/features/utilities/preferences';
import { useThemeStore } from '@/stores/theme-store';
import { type SettingCategory, type SettingDef, SETTINGS } from './app-settings';
import { LibraryData, WorkWith } from './library-data';

const APP_VERSION = import.meta.env.VITE_APP_VERSION ?? '0.1.0';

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

const CATEGORIES: { id: SettingCategory; label: string; icon: IconSvgElement }[] = [
    { id: 'general', label: 'General', icon: Settings02Icon },
    { id: 'appearance', label: 'Appearance', icon: Sun03Icon },
    { id: 'editors', label: 'Editors', icon: SourceCodeIcon },
    { id: 'ai-models', label: 'AI models', icon: AiBrain01Icon },
    { id: 'ai-workspace', label: 'AI workspace', icon: AiChat02Icon },
    { id: 'data', label: 'Data and privacy', icon: DatabaseIcon },
    { id: 'keyboard', label: 'Keyboard shortcuts', icon: KeyboardIcon },
    { id: 'api', label: 'API and MCP', icon: Key01Icon },
    { id: 'about', label: 'About', icon: InformationCircleIcon },
];
const LABEL = Object.fromEntries(CATEGORIES.map((c) => [c.id, c.label])) as Record<
    SettingCategory,
    string
>;

/** A row of its own UI (not a plain value): where it lives, and the words search finds it by. */
interface Extra {
    id: string;
    cat: SettingCategory;
    name: string;
    about: string;
    render: () => ReactNode;
}
const EXTRAS: Extra[] = [
    {
        id: 'theme',
        cat: 'appearance',
        name: 'Theme',
        about: 'Light or dark. ⌘⇧L switches it anywhere.',
        render: () => <ThemeChoice />,
    },
    {
        id: 'models',
        cat: 'ai-models',
        name: 'On-device models',
        about: 'Download, remove and see the use of each model. What you type never leaves this device.',
        render: () => <ModelList />,
    },
    {
        id: 'learning',
        cat: 'ai-workspace',
        name: 'Learn from my choices',
        about: 'The AI workspace puts the tool you picked first next time a similar request comes.',
        render: () => <LearntPicks />,
    },
    {
        id: 'work-with',
        cat: 'ai-workspace',
        name: 'Work with',
        about: 'The assistants offered in Share and in right-click menus.',
        render: () => <WorkWith />,
    },
    {
        id: 'library-data',
        cat: 'data',
        name: 'Library',
        about: 'Export your saved and recent items to a file, bring them back, or clear them.',
        render: () => <LibraryData />,
    },
    {
        id: 'keep-data',
        cat: 'data',
        name: 'Keep this data when space runs low',
        about: 'Asks the browser not to clear your Library and models on its own.',
        render: () => <KeepData />,
    },
    {
        id: 'shared-links',
        cat: 'data',
        name: 'Your shared links',
        about: 'See who opened them, and stop or remove them, in your Library.',
        render: () => (
            <Button size="sm" asChild>
                <Link to="/library">Open Library</Link>
            </Button>
        ),
    },
    {
        id: 'single-keys',
        cat: 'keyboard',
        name: 'Single-key shortcuts',
        about: 'D, L, H and [ work when you’re not typing. Turn off if you use speech input or press keys by accident.',
        render: () => <SingleKeys />,
    },
    {
        id: 'api-keys',
        cat: 'api',
        name: 'API keys',
        about: 'Get a free key for the REST API and the MCP server.',
        render: () => (
            <Button size="sm" asChild>
                <Link to="/api-keys">Open API keys</Link>
            </Button>
        ),
    },
    {
        id: 'mcp',
        cat: 'api',
        name: 'MCP server',
        about: 'Connect an AI assistant to every tool, and test the connection.',
        render: () => (
            <Button size="sm" asChild>
                <Link to="/mcp">Open MCP</Link>
            </Button>
        ),
    },
    {
        id: 'about',
        cat: 'about',
        name: 'DevTools',
        about: `Version ${APP_VERSION}. Tools run in your browser; files stay on your device.`,
        render: () => (
            <span className="flex flex-wrap gap-2">
                {PROJECT_LINKS.map((item) => (
                    <Button key={item.label} size="sm" asChild>
                        <a href={item.href} target="_blank" rel="noreferrer" title={item.title}>
                            <HugeiconsIcon icon={item.icon} />
                            {item.label}
                        </a>
                    </Button>
                ))}
                {PAGE_LINKS.map((item) => (
                    <Button key={item.to} size="sm" asChild>
                        <Link to={item.to}>{item.label}</Link>
                    </Button>
                ))}
            </span>
        ),
    },
];

const words = (text: string) => text.toLowerCase().split(/\s+/).filter(Boolean);
const matches = (query: string[], ...texts: string[]) => {
    const hay = texts.join(' ').toLowerCase();
    return query.every((word) => hay.includes(word));
};

/** /settings: every choice for this browser, by category, with search and Modified marks (as VS Code's settings). */
export function SettingsPage() {
    const [cat, setCat] = useState<SettingCategory>('general');
    const [query, setQuery] = useState('');
    const [modifiedOnly, setModifiedOnly] = useState(false);
    const values = useUtilityPreferences((s) => s.values);
    const [singleKeys] = useSingleKeys();
    const isModified = (def: SettingDef) => {
        const value = values['settings.' + def.id];
        return value !== undefined && value !== def.fallback;
    };
    const modifiedCount = SETTINGS.filter(isModified).length + (singleKeys ? 0 : 1);
    const q = words(query);
    const searching = q.length > 0 || modifiedOnly;
    const plain = SETTINGS.filter((def: SettingDef) =>
        searching
            ? matches(q, LABEL[def.cat], def.name, def.about) && (!modifiedOnly || isModified(def))
            : def.cat === cat,
    );
    const extras = EXTRAS.filter((extra) =>
        searching
            ? matches(q, LABEL[extra.cat], extra.name, extra.about) &&
              (!modifiedOnly || (extra.id === 'single-keys' && !singleKeys))
            : extra.cat === cat,
    );
    const rows = [
        ...plain.map((def) => ({
            id: def.id,
            cat: def.cat,
            node: <ValueRow key={def.id} def={def} />,
        })),
        ...extras.map((extra) => ({
            id: extra.id,
            cat: extra.cat,
            node: (
                <SettingRow
                    key={extra.id}
                    cat={LABEL[extra.cat]}
                    name={extra.name}
                    about={extra.about}
                >
                    {extra.render()}
                </SettingRow>
            ),
        })),
    ].sort(
        (x, y) =>
            CATEGORIES.findIndex((c) => c.id === x.cat) -
            CATEGORIES.findIndex((c) => c.id === y.cat),
    );

    return (
        <main id="main" className="flex min-h-0 flex-1 overflow-hidden bg-surface">
            <nav
                aria-label="Settings categories"
                className="hidden w-[210px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-line p-2 md:flex"
            >
                {CATEGORIES.map((c) => (
                    <button
                        key={c.id}
                        type="button"
                        aria-current={!searching && c.id === cat ? 'page' : undefined}
                        onClick={() => {
                            setCat(c.id);
                            setQuery('');
                            setModifiedOnly(false);
                        }}
                        className="flex h-8 items-center gap-2.5 rounded-lg px-2.5 text-left text-[13px] text-ink hover:bg-surface-2 aria-[current=page]:bg-brand-soft aria-[current=page]:font-medium aria-[current=page]:text-brand-ink"
                    >
                        <HugeiconsIcon icon={c.icon} size={16} />
                        {c.label}
                    </button>
                ))}
            </nav>
            <div data-enter-group className="flex min-w-0 flex-1 flex-col">
                <div className="flex shrink-0 items-center gap-2 border-b border-line px-5 py-3">
                    <TextBox
                        label="Search settings"
                        icon={Search01Icon}
                        type="search"
                        value={query}
                        onChange={setQuery}
                        placeholder="Search settings"
                        className="flex-1"
                    />
                    {modifiedCount > 0 && (
                        <Button
                            size="sm"
                            variant={modifiedOnly ? 'selected' : 'outline'}
                            aria-pressed={modifiedOnly}
                            onClick={() => setModifiedOnly(!modifiedOnly)}
                        >
                            Modified · {modifiedCount}
                        </Button>
                    )}
                </div>
                <div className="flex shrink-0 gap-1.5 overflow-x-auto border-b border-line px-3 py-2 md:hidden">
                    {CATEGORIES.map((c) => (
                        <button
                            key={c.id}
                            type="button"
                            aria-current={!searching && c.id === cat ? 'page' : undefined}
                            onClick={() => {
                                setCat(c.id);
                                setQuery('');
                                setModifiedOnly(false);
                            }}
                            className="h-7 shrink-0 rounded-full border border-line px-3 text-xs text-ink aria-[current=page]:border-brand aria-[current=page]:bg-brand-soft aria-[current=page]:text-brand-ink"
                        >
                            {c.label}
                        </button>
                    ))}
                </div>
                <div className="page-scroll min-h-0 flex-1 overflow-y-auto">
                    <div className="grid max-w-[820px] content-start gap-0.5 px-2 pb-5 md:px-4">
                        <h1 className="px-3.5 pt-3 pb-1.5 text-xl font-bold">
                            {searching ? 'Search results' : LABEL[cat]}
                        </h1>
                        {rows.length ? (
                            rows.map((row) => row.node)
                        ) : (
                            <NoMatches
                                title={
                                    query ? `No settings match “${query}”` : 'Nothing changed yet'
                                }
                            >
                                {query
                                    ? 'Try “theme”, “model” or “shortcut”.'
                                    : 'Settings you change show here.'}
                            </NoMatches>
                        )}
                    </div>
                </div>
            </div>
        </main>
    );
}

/** One setting as the spec draws it: "Category: Name", Modified and Reset, what it does, the control. */
function SettingRow({
    cat,
    name,
    about,
    modified,
    onReset,
    children,
}: {
    cat: string;
    name: string;
    about: string;
    modified?: boolean;
    onReset?: () => void;
    children: ReactNode;
}) {
    return (
        <div
            className={cn(
                'grid min-w-0 gap-1 rounded-lg border-l-2 border-transparent px-3.5 py-3 text-[13px] hover:bg-surface-2/60',
                modified && 'border-brand',
            )}
        >
            <span className="flex flex-wrap items-center gap-2">
                <span>
                    <span className="text-subtle">{cat}: </span>
                    <b className="font-semibold">{name}</b>
                </span>
                {modified && <Badge tone="neutral">Modified</Badge>}
                {modified && onReset && (
                    <button
                        type="button"
                        onClick={onReset}
                        className="text-xs text-brand-ink underline-offset-2 hover:underline"
                    >
                        Reset
                    </button>
                )}
            </span>
            <span className="text-subtle">{about}</span>
            <div className="mt-1">{children}</div>
        </div>
    );
}

/** A plain-value setting: a segmented choice or a switch. */
function ValueRow({ def }: { def: SettingDef }) {
    const [value, setValue] = usePreference<string | boolean>('settings.' + def.id, def.fallback);
    const modified = value !== def.fallback;
    return (
        <SettingRow
            cat={LABEL[def.cat]}
            name={def.name}
            about={def.about}
            modified={modified}
            onReset={() => setValue(def.fallback)}
        >
            {def.choices ? (
                <Segmented
                    variant="spec"
                    ariaLabel={def.name}
                    items={def.choices.map((c) => ({ value: c.value, label: c.label }))}
                    value={String(value)}
                    onChange={(next) => setValue(next)}
                />
            ) : (
                <Switch
                    checked={value === true}
                    onCheckedChange={(on) => setValue(on)}
                    aria-label={def.name}
                />
            )}
        </SettingRow>
    );
}

function ThemeChoice() {
    const theme = useThemeStore((s) => s.theme);
    const toggle = useThemeStore((s) => s.toggle);
    return (
        <Segmented
            variant="spec"
            ariaLabel="Theme"
            items={[
                { value: 'light', label: 'Light' },
                { value: 'dark', label: 'Dark' },
            ]}
            value={theme}
            onChange={(next) => {
                if (next !== theme) toggle();
            }}
        />
    );
}

function SingleKeys() {
    const [on, setOn] = useSingleKeys();
    return <Switch checked={on} onCheckedChange={setOn} aria-label="Single-key shortcuts" />;
}

/** The browser's persistent storage: asked for once; browsers don't offer to give it back. */
function KeepData() {
    const [kept, setKept] = useState<boolean>();
    useEffect(() => {
        void navigator.storage?.persisted?.().then(setKept);
    }, []);
    if (kept === undefined) return <span className="sk block h-5 w-9 rounded-full" />;
    return (
        <span className="flex flex-wrap items-center gap-3">
            <Switch
                checked={kept}
                disabled={kept}
                aria-label="Keep this data when space runs low"
                onCheckedChange={() =>
                    void navigator.storage.persist().then((granted) => {
                        setKept(granted);
                        if (!granted)
                            toast.error(
                                'The browser said no. Bookmarking DevTools or installing it as an app usually lets it keep your data.',
                            );
                    })
                }
            />
            {kept && (
                <span className="text-xs text-subtle">
                    On. Clearing site data in the browser still removes it.
                </span>
            )}
        </span>
    );
}

/** The on-device models, with the space they use. */
function ModelList() {
    const search = useSearchModel();
    const models = useModels((s) => s.models);
    const sizes = useSizes();
    return (
        <div className="grid gap-3">
            <ModelsTotal sizes={sizes} />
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
                <p className="text-xs text-subtle">
                    The total also counts {mb(sizes.runtime)} of engine files most models share.
                    They download with the first model and are removed with the last.
                </p>
            )}
        </div>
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
        <div>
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
        </div>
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
