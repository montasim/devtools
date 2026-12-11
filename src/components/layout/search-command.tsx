import { AiBadge } from '@/features/ai/ai-badge';
import { isAiTask } from '@/features/ai/ai-tasks';
import { useVoiceInput } from '@/features/ai/voice-input';
import { cn } from '@/lib/utils';
import { collectionLink } from '@/features/catalog/collections';
import {
    ApiIcon,
    Download01Icon,
    HelpCircleIcon,
    PanelLeftCloseIcon,
    Share08Icon,
    ArrowRight02Icon,
    Clock01Icon,
    FolderLibraryIcon,
    AiChat02Icon,
    GameController03Icon,
    KeyboardIcon,
    Link01Icon,
    Moon02Icon,
    Search01Icon,
    Settings02Icon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { Fragment, type ReactNode, useEffect, useMemo, useRef, useState } from 'react';

import { useNow } from '@/hooks/use-now';
import { toast } from 'sonner';

import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
    checkSearchModel,
    type Hit,
    searchByMeaning,
    useSearchModel,
} from '@/features/ai/semantic-search';
import { taskScores } from '@/features/ai/request-examples';
import { checkRuntime } from '@/features/ai/models';
import { useModelUsage } from '@/features/ai/model-usage';
import { WorkflowArt, workflowPalettes } from '@/features/catalog/collection-art';
import { ALL_TOOLS, notBuiltMessage } from '@/features/catalog/tools';
import {
    isSecurityTask,
    TASK_IDS,
    TASKS,
    type TaskId,
    taskLink,
    TOOLS,
} from '@/features/json/tasks/registry';
import { toolLabel } from '@/features/library/format';
import type { LibraryTab } from '@/features/library/model';
import { usePastedInput } from '@/features/library/paste-input';
import { useSecuritySnapshot } from '@/features/security/snapshot';
import { loadIntoWorkspace } from '@/features/library/open-in-workspace';
import { useLibrary } from '@/features/library/use-library';

import { GAMES } from '@/features/games/games';
import { useThemeStore } from '@/stores/theme-store';
import { useUiStore } from '@/stores/ui-store';

import { runShortcut } from './shortcuts';

interface SearchCommandProps {
    open: boolean;
    pasted?: { task: TaskId; content: string };
    onOpenChange: (open: boolean) => void;
    onShowShortcuts: () => void;
}

type Group =
    'Pasted input' | 'Tools' | 'Tabs' | 'Saved' | 'Shared links' | 'Recent' | 'Pages & actions';

/** How close in meaning a tool must be for "By meaning" (cosine, all-MiniLM): over a floor, and near the best. */
const MEANING_MIN = 0.35;
const MEANING_SPREAD = 0.12;

interface Entry {
    id: string;
    group: Group;
    title: string;
    /** Shows the AI badge after the title, which also counts as a word of it. */
    ai?: boolean;
    sub?: string;
    /** Shown before the title, e.g. "JSON ›" for a tab. */
    crumb?: string;
    /** Extra words that should find it. */
    kw?: string;
    /** Saved/recent content: searched last. */
    content?: string;
    icon: IconSvgElement;
    task?: TaskId;
    run: () => void;
}

// Same ordering and limits as the prototype (app.js → Global search)
const GROUP_ORDER: Group[] = [
    'Tools',
    'Tabs',
    'Saved',
    'Shared links',
    'Recent',
    'Pages & actions',
];
const GROUP_LIMIT: Record<Group, number> = {
    'Pasted input': 1,
    Tools: 5,
    Tabs: 6,
    Saved: 4,
    'Shared links': 3,
    Recent: 3,
    'Pages & actions': 4,
};
const LIB_TAB: Partial<Record<Group, LibraryTab>> = {
    Saved: 'saved',
    'Shared links': 'shared',
    Recent: 'recent',
};

const reEsc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const short = (s: string) => s.replace(/\s+/g, ' ').slice(0, 70);

/** Every typed word must match somewhere; title matches rank above description and content matches. */
function score(e: Entry, words: string[]) {
    const title = `${e.title}${e.ai ? ' ai' : ''}`.toLowerCase();
    const crumb = (e.crumb ?? '').toLowerCase();
    const rest = `${e.sub ?? ''} ${e.kw ?? ''}`.toLowerCase();
    const content = (e.content ?? '').toLowerCase();
    let s = 0;
    for (const w of words) {
        const wordStart = new RegExp(`(^|[^a-z0-9])${reEsc(w)}`); // from the start of a word, not mid-word
        if (title === w) s += 120;
        else if (title.startsWith(w)) s += 100;
        else if (wordStart.test(title)) s += 80;
        else if (title.includes(w)) s += 60;
        else if (crumb.startsWith(w)) s += 50;
        else if (wordStart.test(rest)) s += 30;
        else if (wordStart.test(content)) s += 15;
        else return 0;
    }
    return s;
}

/** Highlights the first match of each typed word (2+ letters), from the start of a word ("for" not in "platform"). */
function Marked({ text, words }: { text: string; words: string[] }) {
    const ranges: [number, number][] = [];
    const lower = text.toLowerCase();
    for (const w of words) {
        if (w.length < 2) continue;
        for (const m of lower.matchAll(new RegExp(`(?<![a-z0-9])${reEsc(w)}`, 'g'))) {
            const i = m.index;
            if (!ranges.some(([a, b]) => i < b && i + w.length > a)) {
                ranges.push([i, i + w.length]);
                break;
            }
        }
    }
    if (!ranges.length) return <>{text}</>;
    ranges.sort((a, b) => a[0] - b[0]);
    const out: ReactNode[] = [];
    let at = 0;
    ranges.forEach(([a, b]) => {
        if (a > at) out.push(text.slice(at, a));
        out.push(
            <mark
                key={a}
                className="rounded-sm bg-brand-100 px-0.5 text-inherit dark:bg-brand-500/25"
            >
                {text.slice(a, b)}
            </mark>,
        );
        at = b;
    });
    if (at < text.length) out.push(text.slice(at));
    return <>{out}</>;
}

/** ⌘K: one search over the tools (JSON, XML and the catalogue), their tabs, your library and app actions (prototype layout and ranking). */
export function SearchCommand({ open, pasted, onOpenChange, onShowShortcuts }: SearchCommandProps) {
    const navigate = useNavigate();
    const { saved, recent, links } = useLibrary();
    const toggle = useThemeStore((s) => s.toggle);
    const [q, setQ] = useState('');
    const [justOpened, setJustOpened] = useState(false);

    // Each time it opens: an empty search, and the first results cascade in (not while typing)
    const [wasOpen, setWasOpen] = useState(open);
    if (open !== wasOpen) {
        setWasOpen(open);
        if (open) {
            setQ(useUiStore.getState().searchQuery);
            setJustOpened(true);
        }
    }
    useEffect(() => {
        if (!justOpened) return;
        const t = setTimeout(() => setJustOpened(false), 600);
        return () => clearTimeout(t);
    }, [justOpened]);

    const now = useNow();
    const index = useMemo(() => {
        if (!open) return [];
        const go = (fn: () => void) => () => {
            onOpenChange(false);
            fn();
        };
        const openTask = (task: TaskId) => go(() => navigate(taskLink(task)));
        const openLibrary = (tab: LibraryTab) => go(() => navigate({ to: '/library', hash: tab }));
        const openItem = (item: { task: TaskId; content: string; contentB?: string }) =>
            go(() => {
                loadIntoWorkspace(item);
                navigate(taskLink(item.task));
            });
        const host = typeof window === 'undefined' ? '' : window.location.host;
        // Tools not built yet keep the prototype's behaviour: they say so instead of navigating
        const notBuilt = (name: string) => go(() => toast.info(notBuiltMessage(name, true)));
        const suggestion = pasted && TASKS[pasted.task];
        const out: Entry[] = [
            ...(pasted && suggestion
                ? [
                      {
                          id: 'open-pasted-input',
                          group: 'Pasted input' as const,
                          title: `Open in ${TOOLS[suggestion.tool].name}`,
                          sub: suggestion.label,
                          icon: suggestion.icon,
                          task: pasted.task,
                          run: go(() => {
                              if (isSecurityTask(pasted.task)) {
                                  useSecuritySnapshot.getState().clear();
                                  usePastedInput.getState().open(pasted.task, pasted.content);
                              } else {
                                  loadIntoWorkspace(pasted);
                              }
                              void navigate(taskLink(pasted.task));
                          }),
                      },
                  ]
                : []),
            // Every catalogue tool, each followed by its tabs (JSON's are its tasks)
            ...ALL_TOOLS.flatMap((t): Entry[] => [
                {
                    id: `tool-${t.name}`,
                    group: 'Tools',
                    title: t.name,
                    sub: t.description,
                    icon: t.icon,
                    kw: t.group,
                    task: t.route ? TOOLS[t.route.params.tool].defaultTask : undefined,
                    run: t.route
                        ? openTask(TOOLS[t.route.params.tool].defaultTask)
                        : notBuilt(t.name),
                },
                ...(t.route
                    ? TASK_IDS.filter((id) => TASKS[id].tool === t.route?.params.tool).map(
                          (id): Entry => ({
                              id: `tab-${id}`,
                              group: 'Tabs',
                              title: TASKS[id].label,
                              crumb: t.name,
                              sub: TASKS[id].description,
                              kw: isAiTask(id)
                                  ? `${TASKS[id].searchAliases ?? ''} artificial intelligence on-device model`
                                  : TASKS[id].searchAliases,
                              ai: isAiTask(id),
                              icon: TASKS[id].icon,
                              task: id,
                              run: openTask(id),
                          }),
                      )
                    : t.tabs.map((tab): Entry => ({
                          id: `tab-${t.name}-${tab}`,
                          group: 'Tabs',
                          title: tab,
                          crumb: t.name,
                          sub: `Opens ${t.name} on this tab`,
                          icon: t.icon,
                          run: notBuilt(t.name),
                      }))),
            ]),
            ...saved.map((x): Entry => ({
                id: `saved-${x.id}`,
                group: 'Saved',
                title: x.title,
                sub: `${toolLabel(x.task)} · ${short(x.content)}`,
                icon: TASKS[x.task].icon,
                task: x.task,
                content: x.content,
                run: openItem(x),
            })),
            ...links.map((l): Entry => {
                const url = `${host}/${l.code}`;
                const state = l.revoked
                    ? 'turned off'
                    : l.expiresAt != null && l.expiresAt < now
                      ? 'expired'
                      : 'active';
                return {
                    id: `link-${l.code}`,
                    group: 'Shared links',
                    title: l.title || url,
                    sub: `${l.title ? `${url} · ` : ''}${toolLabel(l.task)} · ${state}`,
                    icon: Link01Icon,
                    task: l.task,
                    kw: `${l.code} shared link`,
                    run: openLibrary('shared'),
                };
            }),
            ...recent.map((x): Entry => ({
                id: `recent-${x.id}`,
                group: 'Recent',
                title: toolLabel(x.task),
                sub: short(x.content),
                icon: TASKS[x.task].icon,
                task: x.task,
                content: x.content,
                kw: 'recent history',
                run: openItem(x),
            })),
            {
                id: 'page-ai-workspace',
                group: 'Pages & actions',
                title: 'AI Workspace',
                sub: 'Attach an image or PDF and say what to do — runs on this device',
                icon: AiChat02Icon,
                kw: 'ai chat assistant workspace ask files image pdf',
                run: go(() => navigate({ to: '/ai-workspace' })),
            },
            {
                id: 'page-library',
                group: 'Pages & actions',
                title: 'Library',
                sub: 'Saved items, shared links and recent work',
                icon: FolderLibraryIcon,
                kw: 'library saved',
                run: openLibrary('saved'),
            },
            {
                id: 'page-shared',
                group: 'Pages & actions',
                title: 'Shared links',
                sub: 'Links you created — copy or revoke them',
                icon: Link01Icon,
                kw: 'library share',
                run: openLibrary('shared'),
            },
            {
                id: 'page-history',
                group: 'Pages & actions',
                title: 'History',
                sub: 'Your recent work in any tool',
                icon: Clock01Icon,
                kw: 'recent library',
                run: openLibrary('recent'),
            },
            {
                id: 'page-api-keys',
                group: 'Pages & actions',
                title: 'API keys',
                sub: 'Get or revoke a key for the REST API',
                icon: ApiIcon,
                kw: 'api key token rest developer',
                run: go(() => navigate({ to: '/api-keys' })),
            },
            {
                id: 'page-settings',
                group: 'Pages & actions',
                title: 'Settings',
                sub: 'On-device AI models and storage',
                icon: Settings02Icon,
                kw: 'preferences ai model download storage',
                run: go(() => navigate({ to: '/settings' })),
            },
            {
                id: 'page-ai-tools',
                group: 'Pages & actions',
                title: 'AI tools',
                sub: 'Every tool with an on-device AI model',
                icon: SparklesIcon,
                kw: 'artificial intelligence on-device model machine learning',
                run: go(() => navigate(collectionLink('ai'))),
            },
            {
                id: 'page-games',
                group: 'Pages & actions',
                title: 'Games',
                sub: 'Small games for a break',
                icon: GameController03Icon,
                kw: 'game play fun break',
                run: go(() => navigate({ to: '/games' })),
            },
            ...GAMES.map((game): Entry => ({
                id: `game-${game.id}`,
                group: 'Pages & actions',
                title: game.name,
                crumb: 'Games',
                sub: game.blurb,
                icon: GameController03Icon,
                kw: 'game play',
                run: go(() => navigate({ to: '/games/$game', params: { game: game.id } })),
            })),
            {
                id: 'action-theme',
                group: 'Pages & actions',
                title: 'Switch theme',
                sub: 'Toggle dark and light mode',
                icon: Moon02Icon,
                kw: 'dark light mode appearance',
                run: go(toggle),
            },
            {
                id: 'action-shortcuts',
                group: 'Pages & actions',
                title: 'Keyboard shortcuts',
                sub: 'See every shortcut',
                icon: KeyboardIcon,
                kw: 'keys hotkeys help',
                run: go(onShowShortcuts),
            },
            // The single-key shortcuts as commands too: they press the page's own buttons once ⌘K closes
            ...(
                [
                    ['download', 'Download the result', 'D', Download01Icon, 'save export file'],
                    ['share', 'Copy a share link', 'L', Share08Icon, 'link send'],
                    ['guide', 'Open the guide', 'H', HelpCircleIcon, 'help how tour'],
                    [
                        'toggle-sidebar',
                        'Show or hide the sidebar',
                        '[',
                        PanelLeftCloseIcon,
                        'menu navigation collapse',
                    ],
                ] as const
            ).map(([action, title, key, icon, kw]): Entry => ({
                id: `action-${action}`,
                group: 'Pages & actions',
                title,
                sub: `Shortcut: ${key}`,
                icon,
                kw,
                run: go(() => setTimeout(() => runShortcut(action), 0)),
            })),
        ];
        return out.map((entry, index) => ({
            ...entry,
            palette: workflowPalettes[index % workflowPalettes.length],
        }));
    }, [open, saved, recent, links, navigate, onOpenChange, toggle, onShowShortcuts, now, pasted]);

    const model = useSearchModel();
    useEffect(() => {
        if (open) {
            void checkSearchModel({ warm: true });
            void checkRuntime();
        }
    }, [open]);

    const [hits, setHits] = useState<Hit[]>([]);
    useEffect(() => {
        const text = q.trim();
        if (model.status !== 'ready' || !text) return;
        let live = true;
        const t = setTimeout(() => {
            void Promise.all([searchByMeaning(text), taskScores(text)]).then(([found, tasks]) => {
                if (!live) return;
                // A task one of its example requests matches closely comes up too, at that score
                const score = new Map(found.map((h) => [h.id, h.score]));
                for (const [task, s] of tasks ?? [])
                    if (s > (score.get(`tab-${task}`) ?? -1)) score.set(`tab-${task}`, s);
                setHits(
                    [...score]
                        .map(([id, s]) => ({ id, score: s }))
                        .sort((a, b) => b.score - a.score),
                );
            });
        }, 150);
        return () => {
            live = false;
            clearTimeout(t);
        };
    }, [q, model.status]);

    const words = useMemo(
        () =>
            q
                .trim()
                .toLowerCase()
                .split(/\s+/)
                .filter((word) => word && word !== '&'),
        [q],
    );

    const sections = useMemo(() => {
        if (!words.length) {
            // Nothing typed yet: useful suggestions instead of an empty box
            const pick = (g: Group, titles?: string[]) =>
                index.filter((e) => e.group === g && (!titles || titles.includes(e.title)));
            return [
                { name: 'Pasted input', count: null, extra: null, items: pick('Pasted input') },
                {
                    name: 'Jump to',
                    count: null,
                    extra: null,
                    items: [
                        ...pick('Tools', [
                            'JSON',
                            'XML',
                            'YAML',
                            'CSV',
                            'SQL',
                            'Markdown',
                            'Base64',
                            'URL encode',
                            'HTML entities',
                            'Unicode',
                            'Emoji',
                            'Fancy text',
                            'Leet text',
                            'Text art',
                        ]),
                        ...pick('Tabs', ['Compare']),
                        ...pick('Pages & actions', ['Library']),
                    ],
                },
                { name: 'Recent', count: null, extra: null, items: pick('Recent').slice(0, 3) },
                { name: 'Saved', count: null, extra: null, items: pick('Saved').slice(0, 3) },
            ].filter((s) => s.items.length);
        }
        const matches = index.map((e) => ({ e, s: score(e, words) })).filter((h) => h.s > 0);
        // The group holding the best match comes first (e.g. "minify" → Tabs before Tools)
        const best = (g: Group) =>
            Math.max(0, ...matches.filter((h) => h.e.group === g).map((h) => h.s));
        const byWords = [...GROUP_ORDER]
            .sort((a, b) => best(b) - best(a) || GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b))
            .map((g) => {
                const inGroup = matches.filter((h) => h.e.group === g).sort((a, b) => b.s - a.s);
                const more = inGroup.length - GROUP_LIMIT[g];
                const tab = LIB_TAB[g];
                const extra: ReactNode =
                    more > 0 && tab ? (
                        <button
                            type="button"
                            onClick={() => {
                                onOpenChange(false);
                                navigate({ to: '/library', hash: tab });
                            }}
                            className="tracking-normal text-brand-600 normal-case hover:underline dark:text-brand-400"
                        >
                            See all {inGroup.length} in Library
                        </button>
                    ) : more > 0 ? (
                        <span className="tracking-normal normal-case">
                            +{more} more — keep typing
                        </span>
                    ) : null;
                return {
                    name: g,
                    count: inGroup.length,
                    extra,
                    items: inGroup.slice(0, GROUP_LIMIT[g]).map((h) => h.e),
                };
            })
            .filter((s) => s.items.length);
        // Tools close in meaning that the words didn't already find
        const shown = new Set(byWords.flatMap((s) => s.items.map((e) => e.id)));
        const byId = new Map(index.map((e) => [e.id, e]));
        const meaning = hits
            .filter(
                (h) =>
                    h.score >= Math.max(MEANING_MIN, (hits[0]?.score ?? 0) - MEANING_SPREAD) &&
                    !shown.has(h.id),
            )
            .slice(0, 5)
            .flatMap((h) => byId.get(h.id) ?? []);
        return meaning.length
            ? [...byWords, { name: 'By meaning', count: null, extra: null, items: meaning }]
            : byWords;
    }, [index, words, hits, navigate, onOpenChange]);

    // A described task ("make my photo smaller"), not a name: offer search by meaning
    // Usage for Settings, once per opening while the model is ready: a search made, a search only
    // meaning answered, and tools opened from it
    const record = useModelUsage((s) => s.record);
    const counted = useRef({ typed: false, search: false });
    useEffect(() => {
        if (open) counted.current = { typed: false, search: false };
    }, [open]);
    const typed = open && model.status === 'ready' && words.length > 0;
    const onlyMeaning = typed && sections[0]?.name === 'By meaning';
    useEffect(() => {
        if (typed && !counted.current.typed) {
            counted.current.typed = true;
            record('typed');
        }
        if (onlyMeaning && !counted.current.search) {
            counted.current.search = true;
            record('search');
        }
    }, [typed, onlyMeaning, record]);

    // Speaking replaces the query (a search is said again, not added to), without the closing full stop
    const voice = useVoiceInput(
        { onText: (said) => said && setQ(said.replace(/[.!?]+$/, '')), withSearch: true },
        'search',
    );

    const offerMeaning =
        words.length >= 2 &&
        (model.status === 'absent' ||
            model.status === 'error' ||
            model.status === 'downloading' ||
            model.status === 'preparing');

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            {voice.dialog}
            <DialogContent
                showClose={false}
                data-parts="custom"
                data-just-opened={justOpened ? '' : undefined}
                aria-describedby={undefined}
                className="top-[8dvh] flex max-h-[86dvh] w-[min(94vw,704px)] translate-y-0 overflow-hidden p-0"
            >
                <DialogTitle className="sr-only">Search everything</DialogTitle>
                <Command loop shouldFilter={false} label="Search everything" className="min-h-0">
                    <CommandInput
                        value={q}
                        onValueChange={setQ}
                        placeholder="Search tools and saved items, or describe what you want to do…"
                        aria-label="Search everything"
                        autoFocus
                        action={
                            <>
                                {voice.meter('max-sm:hidden')}
                                {voice.button}
                            </>
                        }
                        readOnly={voice.listening}
                    />
                    {voice.status && (
                        <p
                            role="status"
                            className={cn(
                                'shrink-0 border-b border-slate-200 px-4 py-2 text-xs text-slate-600 dark:border-white/10 dark:text-slate-300',
                                voice.problem && 'text-rose-700 dark:text-rose-300',
                            )}
                        >
                            {voice.status}
                        </p>
                    )}
                    <CommandList aria-label="Results">
                        <CommandEmpty>
                            <HugeiconsIcon
                                icon={Search01Icon}
                                size={24}
                                className="mx-auto mb-2 block text-slate-600 dark:text-slate-300"
                            />
                            Nothing matches “{q.trim()}”.
                            <br />
                            <span className="text-xs">
                                Try a tool (“base64”), a tab (“minify”) or something you saved.
                            </span>
                        </CommandEmpty>
                        {sections.map((s) => (
                            <CommandGroup
                                key={s.name}
                                heading={
                                    <span className="flex items-center justify-between gap-3">
                                        <span className="flex items-center gap-1.5">
                                            {s.name}
                                            {s.count != null && ` · ${s.count}`}
                                            {s.name === 'By meaning' && <AiBadge />}
                                        </span>
                                        {s.extra}
                                    </span>
                                }
                            >
                                {s.items.map((e) => (
                                    <CommandItem
                                        key={e.id}
                                        value={e.id}
                                        onSelect={
                                            s.name === 'By meaning'
                                                ? () => {
                                                      record('open');
                                                      e.run();
                                                  }
                                                : e.run
                                        }
                                    >
                                        <WorkflowArt
                                            icon={e.icon}
                                            palette={e.palette}
                                            size="thumbnail"
                                            workflow={e.task ? { task: e.task } : undefined}
                                        />
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm leading-snug font-medium text-slate-800 dark:text-slate-100">
                                                {e.crumb && (
                                                    <span className="font-normal text-slate-600 dark:text-slate-300">
                                                        {e.crumb} ›{' '}
                                                    </span>
                                                )}
                                                <Marked text={e.title} words={words} />
                                                {e.ai && <AiBadge className="ml-1.5 align-[1px]" />}
                                            </span>
                                            <span className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-slate-600 sm:line-clamp-1 dark:text-slate-300">
                                                <Marked text={e.sub ?? ''} words={words} />
                                            </span>
                                        </span>
                                        <HugeiconsIcon
                                            icon={ArrowRight02Icon}
                                            size={14}
                                            className="shrink-0 text-brand-700 opacity-0 group-data-[selected=true]:opacity-100 dark:text-brand-300"
                                        />
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        ))}
                        {offerMeaning && (
                            <CommandGroup
                                heading={
                                    <span className="flex items-center gap-1.5">
                                        Search by meaning <AiBadge />
                                    </span>
                                }
                            >
                                <MeaningOffer
                                    status={model.status}
                                    progress={model.progress}
                                    onDownload={voice.offerSearch}
                                    mb={voice.searchOfferMb}
                                />
                            </CommandGroup>
                        )}
                    </CommandList>
                    <div className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 dark:border-white/10 dark:bg-zinc-950/40 dark:text-slate-300">
                        <span>
                            <Kbd>↑</Kbd> <Kbd>↓</Kbd> move
                        </span>
                        <span>
                            <Kbd>Enter</Kbd> open
                        </span>
                        <span>
                            <Kbd>Esc</Kbd> close
                        </span>
                        <span className="ml-auto hidden items-center gap-1.5 sm:flex">
                            {model.status === 'ready' ? (
                                <>
                                    <AiBadge />
                                    Understands what you mean · runs on this device
                                </>
                            ) : (
                                'Searches tools, tabs and your library'
                            )}
                        </span>
                    </div>
                </Command>
            </DialogContent>
        </Dialog>
    );
}

/** Asks before downloading the search model, then shows its progress in the same row. */
function MeaningOffer({
    status,
    progress,
    onDownload,
    mb,
}: {
    status: string;
    progress: number;
    onDownload: () => void;
    /** The download it offers: the search model, plus voice typing when that isn't here yet. */
    mb: number;
}) {
    const busy = status === 'downloading' || status === 'preparing';
    const pct = Math.round(progress * 100);
    return (
        <CommandItem value="meaning-offer" disabled={busy} onSelect={onDownload}>
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                <HugeiconsIcon icon={SparklesIcon} size={18} />
            </span>
            <span className="min-w-0 flex-1">
                <span className="block text-sm leading-snug font-medium text-slate-800 dark:text-slate-100">
                    {status === 'downloading'
                        ? `Downloading the search model… ${pct}%`
                        : status === 'preparing'
                          ? 'Reading the tool list…'
                          : status === 'error'
                            ? 'The download stopped. Try again'
                            : 'Find tools by what you want to do'}
                </span>
                {busy ? (
                    <span
                        role="progressbar"
                        aria-label="Search model"
                        aria-valuenow={pct}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-white/10"
                    >
                        <span
                            className="block h-full rounded-full bg-brand-500 transition-[width] duration-300"
                            style={{ width: `${pct}%` }}
                        />
                    </span>
                ) : (
                    <span className="mt-0.5 block text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                        Downloads {mb} MB once, with voice search. It runs on this device; what you
                        type or say never leaves it.
                    </span>
                )}
            </span>
            {!busy && (
                <span className="shrink-0 text-xs font-medium text-brand-700 dark:text-brand-300">
                    Download
                </span>
            )}
        </CommandItem>
    );
}

/** A keyboard key, as in the prototype's shortcuts list (`.kbd` in app.css). */
export function Kbd({ children }: { children: ReactNode }) {
    return <kbd className="kbd">{children}</kbd>;
}

/** Keys joined by spaces, like the prototype ("Ctrl K", "Alt ↓ / ↑"). */
export function Keys({ keys }: { keys: string[] }) {
    return (
        <>
            {keys.map((k, i) => (
                <Fragment key={`${k}-${i}`}>
                    {i > 0 && ' '}
                    {k === '/' ? '/' : <Kbd>{k}</Kbd>}
                </Fragment>
            ))}
        </>
    );
}
