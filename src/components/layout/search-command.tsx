import {
    ApiIcon,
    ArrowRight02Icon,
    Clock01Icon,
    FolderLibraryIcon,
    KeyboardIcon,
    Link01Icon,
    Moon02Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { Fragment, type ReactNode, useEffect, useMemo, useState } from 'react';

import { useNow } from '@/hooks/use-now';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
    Command,
    CommandEmpty,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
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

import { useThemeStore } from '@/stores/theme-store';

interface SearchCommandProps {
    open: boolean;
    pasted?: { task: TaskId; content: string };
    pasteMode: boolean;
    onPasteText: (text: string) => boolean;
    onOpenChange: (open: boolean) => void;
    onShowShortcuts: () => void;
}

type Group =
    'Pasted input' | 'Tools' | 'Tabs' | 'Saved' | 'Shared links' | 'Recent' | 'Pages & actions';

interface Entry {
    id: string;
    group: Group;
    title: string;
    sub?: string;
    /** Shown before the title, e.g. "JSON ›" for a tab. */
    crumb?: string;
    /** Extra words that should find it. */
    kw?: string;
    /** Saved/recent content: searched last. */
    content?: string;
    icon: IconSvgElement;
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
    const title = e.title.toLowerCase();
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

/** Highlights the first match of each typed word (2+ letters). */
function Marked({ text, words }: { text: string; words: string[] }) {
    const ranges: [number, number][] = [];
    const lower = text.toLowerCase();
    for (const w of words) {
        if (w.length < 2) continue;
        let from = 0;
        for (;;) {
            const i = lower.indexOf(w, from);
            if (i < 0) break;
            if (!ranges.some(([a, b]) => i < b && i + w.length > a)) {
                ranges.push([i, i + w.length]);
                break;
            }
            from = i + 1;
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
export function SearchCommand({
    open,
    pasted,
    pasteMode,
    onPasteText,
    onOpenChange,
    onShowShortcuts,
}: SearchCommandProps) {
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
            setQ('');
            setJustOpened(true);
        }
    }
    useEffect(() => {
        if (!justOpened) return;
        const t = setTimeout(() => setJustOpened(false), 600);
        return () => clearTimeout(t);
    }, [justOpened]);

    const now = useNow();
    const index = useMemo<Entry[]>(() => {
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
                              icon: TASKS[id].icon,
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
                content: x.content,
                kw: 'recent history',
                run: openItem(x),
            })),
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
        ];
        return out;
    }, [open, saved, recent, links, navigate, onOpenChange, toggle, onShowShortcuts, now, pasted]);

    const words = useMemo(() => q.trim().toLowerCase().split(/\s+/).filter(Boolean), [q]);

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
        const hits = index.map((e) => ({ e, s: score(e, words) })).filter((h) => h.s > 0);
        // The group holding the best match comes first (e.g. "minify" → Tabs before Tools)
        const best = (g: Group) =>
            Math.max(0, ...hits.filter((h) => h.e.group === g).map((h) => h.s));
        return [...GROUP_ORDER]
            .sort((a, b) => best(b) - best(a) || GROUP_ORDER.indexOf(a) - GROUP_ORDER.indexOf(b))
            .map((g) => {
                const inGroup = hits.filter((h) => h.e.group === g).sort((a, b) => b.s - a.s);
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
    }, [index, words, navigate, onOpenChange]);

    if (pasteMode)
        return (
            <Dialog open={open} onOpenChange={onOpenChange}>
                <DialogContent>
                    <PastePrompt onPasteText={onPasteText} />
                </DialogContent>
            </Dialog>
        );

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent
                showClose={false}
                data-parts="custom"
                data-just-opened={justOpened ? '' : undefined}
                aria-describedby={undefined}
                className="top-[10vh] w-[min(94vw,704px)] translate-y-0 overflow-hidden p-0"
            >
                <DialogTitle className="sr-only">Search everything</DialogTitle>
                <Command loop shouldFilter={false} label="Search everything">
                    <CommandInput
                        value={q}
                        onValueChange={setQ}
                        placeholder="Search tools, tabs, saved items, shared links…"
                        aria-label="Search everything"
                        autoFocus
                    />
                    <CommandList aria-label="Results">
                        <CommandEmpty>
                            <HugeiconsIcon
                                icon={Search01Icon}
                                size={24}
                                className="mx-auto mb-2 block text-slate-400"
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
                                        <span>
                                            {s.name}
                                            {s.count != null && ` · ${s.count}`}
                                        </span>
                                        {s.extra}
                                    </span>
                                }
                            >
                                {s.items.map((e) => (
                                    <CommandItem key={e.id} value={e.id} onSelect={e.run}>
                                        <span className="cmd-tile grid size-8 shrink-0 place-items-center rounded-lg bg-slate-100 text-slate-600 dark:bg-white/5 dark:text-slate-300">
                                            <HugeiconsIcon icon={e.icon} size={16} />
                                        </span>
                                        <span className="min-w-0 flex-1">
                                            <span className="block truncate text-sm font-medium">
                                                {e.crumb && (
                                                    <span className="font-normal text-slate-500 dark:text-slate-400">
                                                        {e.crumb} ›{' '}
                                                    </span>
                                                )}
                                                <Marked text={e.title} words={words} />
                                            </span>
                                            <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                                                <Marked text={e.sub ?? ''} words={words} />
                                            </span>
                                        </span>
                                        <HugeiconsIcon
                                            icon={ArrowRight02Icon}
                                            size={14}
                                            className="shrink-0 text-slate-400 opacity-0 group-data-[selected=true]:opacity-100"
                                        />
                                    </CommandItem>
                                ))}
                            </CommandGroup>
                        ))}
                    </CommandList>
                    <div className="flex items-center gap-4 border-t border-slate-200 px-4 py-2 text-[11px] text-slate-500 dark:border-white/10 dark:text-slate-400">
                        <span>
                            <Kbd>↑</Kbd> <Kbd>↓</Kbd> move
                        </span>
                        <span>
                            <Kbd>Enter</Kbd> open
                        </span>
                        <span>
                            <Kbd>Esc</Kbd> close
                        </span>
                        <span className="ml-auto">Searches tools, tabs and your library</span>
                    </div>
                </Command>
            </DialogContent>
        </Dialog>
    );
}

function PastePrompt({ onPasteText }: { onPasteText: (text: string) => boolean }) {
    const [text, setText] = useState('');
    const [unrecognized, setUnrecognized] = useState(false);

    const findTool = (content: string) => {
        const found = onPasteText(content);
        setUnrecognized(!found && !!content.trim());
        return found;
    };

    return (
        <form
            onSubmit={(event) => {
                event.preventDefault();
                findTool(text);
            }}
        >
            <DialogTitle>Paste to find a tool</DialogTitle>
            <DialogDescription className="mt-1 pr-8">
                Paste JSON, a cURL command, a timestamp, or a SQL schema for a tool suggestion.
            </DialogDescription>
            <textarea
                aria-label="Text to match with a tool"
                autoFocus
                rows={5}
                spellCheck={false}
                autoCapitalize="none"
                value={text}
                onChange={(event) => {
                    setText(event.target.value);
                    setUnrecognized(false);
                }}
                onPaste={(event) => {
                    const { selectionStart, selectionEnd } = event.currentTarget;
                    const clipboard = event.clipboardData.getData('text/plain');
                    if (!clipboard) return;
                    event.preventDefault();
                    const next =
                        text.slice(0, selectionStart) + clipboard + text.slice(selectionEnd);
                    if (!findTool(next)) setText(next);
                }}
                placeholder="Paste here"
                className="mt-4 block w-full resize-y rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 font-mono text-sm focus-visible:ring-2 focus-visible:ring-brand-500/40 focus-visible:outline-none dark:border-white/10 dark:bg-white/5"
            />
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                <p role="status" className="text-sm text-slate-500 dark:text-slate-400">
                    {unrecognized
                        ? 'No tool matched. Try a different format.'
                        : 'Detection runs in your browser.'}
                </p>
                <Button type="submit" size="sm" disabled={!text.trim()}>
                    Find tool
                </Button>
            </div>
        </form>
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
