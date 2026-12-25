import {
    ClipboardIcon,
    Copy01Icon,
    EraserIcon,
    Link01Icon,
    LinkSquare02Icon,
    RulerIcon,
    Scissor01Icon,
    Search01Icon,
    SparklesIcon,
    SquareUnlock01Icon,
    StarIcon,
    TextSelectionIcon,
    CodeIcon,
    Bookmark02Icon,
    ChatBotIcon,
    Copy02Icon,
    Download04Icon,
    File01Icon,
    GitCompareIcon,
    Share08Icon,
} from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';

import {
    ContextMenuPanel,
    ContextMenuSheet,
    type ContextMenuEntry,
} from '@/components/ui/overlays';
import { useFavourites } from '@/hooks/use-favourites';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { ArrowRight02Icon } from '@/lib/arrow-icons';
import { findTool } from '@/lib/catalog';
import { COPY_FORMS, copyAs, resultActions, resultTextOr } from '@/lib/result-actions';
import { openAssistant } from '@/lib/share-actions';
import { resultPart, shownText } from '@/lib/shown-result';
import { TEXT_INPUT_TOOLS } from '@/tools/text-inputs';
import { toolLook } from '@/lib/tool-look';
import { ASSISTANT_NAMES, readSetting, WORK_WITH_KEY } from '@/stores/settings';
import { useToolValuesStore } from '@/stores/tool-values';
import { uiZoom } from '@/lib/appearance';
import { t } from '@/lib/language';

export type ContextTarget =
    | { kind: 'selection'; text: string; x: number; y: number }
    | { kind: 'input'; element: HTMLElement; x: number; y: number }
    | { kind: 'tool'; id: string; x: number; y: number }
    | { kind: 'result'; text: string; x: number; y: number }
    | { kind: 'page'; x: number; y: number };

const FIELDS =
    'input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=""],[contenteditable=true]';

export function contextTarget(event: {
    target: EventTarget | null;
    clientX: number;
    clientY: number;
}): ContextTarget {
    const at = { x: event.clientX / uiZoom(), y: event.clientY / uiZoom() };
    const element = event.target instanceof Element ? event.target : null;
    const field = element?.closest<HTMLElement>(FIELDS);
    const text = window.getSelection()?.toString().trim() ?? '';
    const main = element?.closest<HTMLElement>('[data-slot=workspace-main]');
    const part = main ? resultPart(main) : undefined;
    const inResult = Boolean(part && element && part.contains(element));
    if (field && !(inResult && readOnly(field))) return { kind: 'input', element: field, ...at };
    if (text) return { kind: 'selection', text, ...at };
    if (main && inResult)
        return {
            kind: 'result',
            text: resultTextOr(() =>
                field instanceof HTMLTextAreaElement || field instanceof HTMLInputElement
                    ? field.value
                    : shownText(main),
            ),
            ...at,
        };
    const id = element?.closest<HTMLElement>('[data-tool-id]')?.dataset.toolId;
    if (id) return { kind: 'tool', id, ...at };
    return { kind: 'page', ...at };
}

export function suggestTool(text: string) {
    if (/^eyJ[\w-]+\.[\w-]+\.[\w-]*$/.test(text))
        return { label: 'Looks like a JWT', tool: 'jwt-decoder' };
    if (/^[[{]/.test(text)) {
        try {
            JSON.parse(text);
            return { label: 'Looks like JSON', tool: 'json-studio' };
        } catch {
            return undefined;
        }
    }
    return undefined;
}

const LIKELY_NEXT = [
    'text-analyzer',
    'find-and-replace',
    'text-cleaner',
    'translator',
    'text-to-pdf',
];

export type MenuNotice = (title: string, detail?: string, failed?: boolean) => void;

const BLOCKED = 'The browser blocked the clipboard. Use the keyboard shortcut instead.';

function copyText(text: string, tell: MenuNotice, what = 'Copied') {
    navigator.clipboard.writeText(text).then(
        () => tell(what),
        () => tell('Couldn’t copy', BLOCKED, true),
    );
}

const readOnly = (element: HTMLElement) =>
    (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) &&
    (element.readOnly || element.disabled);

const selected = (element: HTMLElement) =>
    element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement
        ? element.value.slice(element.selectionStart ?? 0, element.selectionEnd ?? 0)
        : (window.getSelection()?.toString() ?? '');

function edit(element: HTMLElement, command: 'cut' | 'copy' | 'selectAll' | 'delete') {
    element.focus();
    if (command === 'delete') {
        document.execCommand('selectAll');
        return document.execCommand('delete');
    }
    return document.execCommand(command);
}

function cutOrCopy(element: HTMLElement, command: 'cut' | 'copy', tell: MenuNotice) {
    const text = selected(element);
    if (!text) {
        tell('Nothing selected', 'Select some text first, or use Select all.', true);
        return;
    }
    if (edit(element, command)) tell(command === 'cut' ? 'Cut' : 'Copied');
    else copyText(text, tell);
}

function paste(element: HTMLElement, tell: MenuNotice) {
    navigator.clipboard.readText().then(
        (text) => {
            element.focus();
            document.execCommand('insertText', false, text);
        },
        () =>
            tell(
                'Couldn’t paste',
                'The browser blocked reading the clipboard. Press ⌘ V instead.',
                true,
            ),
    );
}

function withClose(entries: ContextMenuEntry[], close: () => void): ContextMenuEntry[] {
    return entries.map((entry) => {
        if (entry === 'separator' || 'heading' in entry) return entry;
        if ('items' in entry && entry.items)
            return { ...entry, items: withClose(entry.items, close) };
        const { onSelect } = entry;
        return {
            ...entry,
            onSelect: () => {
                close();
                setTimeout(() => onSelect?.(), 0);
            },
        };
    });
}

export function AppContextMenu({
    target,
    size,
    toolId,
    openSearch,
    onNotice,
    onClose,
}: {
    target: ContextTarget;
    size: WorkspaceSize;
    toolId?: string;
    openSearch: (query?: string) => void;
    onNotice: MenuNotice;
    onClose: () => void;
}) {
    const navigate = useNavigate();
    const favourites = useFavourites();
    const openTool = (id: string) =>
        void navigate({ to: '/tools/$toolId', params: { toolId: id } });
    const openWith = (id: string, text: string) => {
        useToolValuesStore.getState().set(id, 'text', text);
        openTool(id);
    };
    const toolLink = (id: string) => `${window.location.origin}/tools/${id}`;
    const askAi: ContextMenuEntry = {
        icon: SparklesIcon,
        label: 'Ask in the AI workspace',
        onSelect: () => void navigate({ to: '/ai' }),
    };
    const findATool: ContextMenuEntry = {
        icon: Search01Icon,
        label: 'Find a tool…',
        shortcut: '⌘ K',
        onSelect: () => openSearch(),
    };
    const favourite = (id: string): ContextMenuEntry => ({
        icon: StarIcon,
        label: favourites.has(id) ? 'Remove from Favorites' : 'Add to Favorites',
        onSelect: () => favourites.toggle(id),
    });
    const favouriteTools = favourites.ids.flatMap((id) => findTool(id) ?? []);
    const openFavourite: ContextMenuEntry = {
        icon: StarIcon,
        label: 'Favorites',
        submenu: true,
        items:
            favouriteTools.length === 0
                ? [{ heading: 'Star a tool to add it here' }]
                : favouriteTools.map((hit) => ({
                      icon: toolLook(hit.tool, hit.group.id, hit.section.name).icon,
                      label: hit.tool.name,
                      onSelect: () => openTool(hit.tool.id),
                  })),
    };
    const sendTargets = (from?: string) => {
        const here = from ? findTool(from)?.section.name : undefined;
        const offered = TEXT_INPUT_TOOLS.flatMap((id) => {
            const hit = findTool(id);
            return id !== from && hit ? [{ id, name: hit.tool.name, hit }] : [];
        });
        type Offer = (typeof offered)[number];
        const picks: Offer[] = LIKELY_NEXT.flatMap((id) =>
            offered.filter((offer) => offer.id === id),
        ).slice(0, 4);
        const sections = [...new Set(offered.map((offer) => offer.hit.section.name))].sort(
            (x, y) => Number(x === here) - Number(y === here),
        );
        for (let round = 0; picks.length < 6 && round < offered.length; round += 1)
            for (const section of sections) {
                const next = offered.filter((offer) => offer.hit.section.name === section)[round];
                if (next && picks.length < 6 && !picks.includes(next)) picks.push(next);
            }
        return picks;
    };
    const menus: Record<
        ContextTarget['kind'],
        () => { title: string; entries: ContextMenuEntry[] }
    > = {
        selection: () => {
            const text = target.kind === 'selection' ? target.text : '';
            const hint = suggestTool(text);
            const preview = text.length > 24 ? `${text.slice(0, 24)}…` : text;
            return {
                title: 'Selected text',
                entries: [
                    { heading: t('“{{a}}” · {{b}} characters', { a: preview, b: text.length }) },
                    ...(hint && findTool(hint.tool)
                        ? [
                              {
                                  icon: SquareUnlock01Icon,
                                  smart: hint.label,
                                  detail: t('Open it in {{a}}', {
                                      a: findTool(hint.tool)?.tool.name,
                                  }),
                                  onSelect: () => openWith(hint.tool, text),
                              },
                          ]
                        : []),
                    {
                        icon: Copy01Icon,
                        label: 'Copy',
                        shortcut: '⌘ C',
                        onSelect: () => copyText(text, onNotice),
                    },
                    {
                        icon: Search01Icon,
                        label: 'Search DevTools for it',
                        shortcut: '⌘ K',
                        onSelect: () => openSearch(text.slice(0, 60)),
                    },
                    ...(findTool('character-counter')
                        ? [
                              {
                                  icon: RulerIcon,
                                  label: 'Count characters and words',
                                  onSelect: () => openWith('character-counter', text),
                              },
                          ]
                        : []),
                    'separator',
                    askAi,
                ],
            };
        },
        input: () => {
            const element = target.kind === 'input' ? target.element : document.body;
            const locked = readOnly(element);
            const changeable: ContextMenuEntry[] = locked
                ? []
                : [
                      {
                          icon: ClipboardIcon,
                          label: 'Paste',
                          shortcut: '⌘ V',
                          onSelect: () => paste(element, onNotice),
                      },
                      {
                          icon: Scissor01Icon,
                          label: 'Cut',
                          shortcut: '⌘ X',
                          onSelect: () => cutOrCopy(element, 'cut', onNotice),
                      },
                  ];
            return {
                title: locked ? 'Result' : 'Input area',
                entries: [
                    ...changeable,
                    {
                        icon: Copy01Icon,
                        label: 'Copy',
                        shortcut: '⌘ C',
                        onSelect: () => cutOrCopy(element, 'copy', onNotice),
                    },
                    {
                        icon: TextSelectionIcon,
                        label: 'Select all',
                        shortcut: '⌘ A',
                        onSelect: () => edit(element, 'selectAll'),
                    },
                    ...(locked
                        ? []
                        : [
                              {
                                  icon: EraserIcon,
                                  label: 'Clear',
                                  onSelect: () => edit(element, 'delete'),
                              },
                          ]),
                    'separator',
                    findATool,
                    askAi,
                ],
            };
        },
        result: () => {
            const text = target.kind === 'result' ? target.text : '';
            const actions = resultActions();
            const from = actions?.toolId ?? toolId;
            const typed = from ? useToolValuesStore.getState().tools[from]?.text : undefined;
            const shared = !actions?.secret;
            const prompt = `Here is the result from the ${actions?.title ?? 'DevTools'} tool:\n\n${text}`;
            const textEntries: ContextMenuEntry[] = text
                ? [
                      {
                          icon: Copy01Icon,
                          label: 'Copy',
                          shortcut: '⌘ ⇧ C',
                          onSelect: () => copyText(text, onNotice, 'Result copied'),
                      },
                      {
                          icon: Copy02Icon,
                          label: 'Copy as',
                          submenu: true,
                          items: COPY_FORMS.map((form) => ({
                              icon: File01Icon,
                              label: form,
                              onSelect: () =>
                                  copyText(
                                      copyAs(text, form),
                                      onNotice,
                                      `Copied as ${form.toLowerCase()}`,
                                  ),
                          })),
                      },
                  ]
                : [{ heading: 'Nothing to copy yet' }];
            const formats = text ? (actions?.formats ?? []) : [];
            const saving: ContextMenuEntry[] = [
                ...(actions?.save
                    ? [
                          {
                              icon: Bookmark02Icon,
                              label: 'Save to Library…',
                              shortcut: '⌘ S',
                              onSelect: actions.save,
                          },
                      ]
                    : []),
                ...(actions?.share && shared
                    ? [{ icon: Share08Icon, label: 'Share a link…', onSelect: actions.share }]
                    : []),
            ];
            const sending: ContextMenuEntry[] =
                text && shared
                    ? [
                          {
                              icon: ArrowRight02Icon,
                              label: 'Send to another tool',
                              submenu: true,
                              items: [
                                  { heading: 'The result becomes its input' },
                                  ...sendTargets(from).map(({ id, name, hit }) => ({
                                      icon: toolLook(hit.tool, hit.group.id, hit.section.name).icon,
                                      label: name,
                                      onSelect: () => openWith(id, text),
                                  })),
                                  'separator' as const,
                                  findATool,
                              ],
                          },
                          ...(typeof typed === 'string' && typed.trim() && findTool('text-diff')
                              ? [
                                    {
                                        icon: GitCompareIcon,
                                        label: 'Compare with the input',
                                        onSelect: () => {
                                            const store = useToolValuesStore.getState();
                                            store.set('text-diff', 'a', typed);
                                            store.set('text-diff', 'b', text);
                                            openTool('text-diff');
                                        },
                                    },
                                ]
                              : []),
                      ]
                    : [];
            return {
                title: 'Result',
                entries: [
                    ...textEntries,
                    ...(formats.length
                        ? [
                              {
                                  icon: Download04Icon,
                                  label: 'Download as',
                                  submenu: true,
                                  items: formats.map((format) => ({
                                      icon: File01Icon,
                                      label: format.label,
                                      onSelect: format.onSelect,
                                  })),
                              },
                          ]
                        : []),
                    ...(saving.length ? ['separator' as const, ...saving] : []),
                    ...(sending.length ? ['separator' as const, ...sending] : []),
                    ...(text && shared
                        ? [
                              'separator' as const,
                              {
                                  icon: SparklesIcon,
                                  label: 'Work with AI',
                                  submenu: true,
                                  items: [
                                      ...readSetting<string[]>(WORK_WITH_KEY, ASSISTANT_NAMES).map(
                                          (name) => ({
                                              icon: ChatBotIcon,
                                              label: `Work with ${name}`,
                                              onSelect: () => {
                                                  openAssistant(name, prompt, '');
                                                  onNotice(
                                                      `Opening ${name}`,
                                                      'The result is also on your clipboard.',
                                                  );
                                              },
                                          }),
                                      ),
                                      'separator' as const,
                                      askAi,
                                  ],
                              },
                          ]
                        : []),
                ],
            };
        },
        tool: () => {
            const id = target.kind === 'tool' ? target.id : '';
            return {
                title: findTool(id)?.tool.name ?? 'Tool',
                entries: [
                    {
                        icon: LinkSquare02Icon,
                        label: 'Open in a new tab',
                        onSelect: () => window.open(`/tools/${id}`, '_blank', 'noopener'),
                    },
                    'separator',
                    favourite(id),
                    {
                        icon: Link01Icon,
                        label: 'Copy link',
                        onSelect: () => copyText(toolLink(id), onNotice, 'Link copied'),
                    },
                ],
            };
        },
        page: () => ({
            title: toolId ? (findTool(toolId)?.tool.name ?? 'This page') : 'This page',
            entries: [
                ...(toolId ? [favourite(toolId)] : []),
                openFavourite,
                'separator',
                findATool,
                askAi,
                'separator',
                {
                    icon: Link01Icon,
                    label: 'Copy link to this page',
                    onSelect: () => copyText(window.location.href, onNotice, 'Link copied'),
                },
                ...(toolId
                    ? [
                          {
                              icon: CodeIcon,
                              label: 'Copy the tool’s ID',
                              onSelect: () => copyText(toolId, onNotice, 'ID copied'),
                          },
                      ]
                    : []),
            ],
        }),
    };
    const menu = menus[target.kind]();
    const entries = withClose(menu.entries, onClose);
    if (size === 'phone')
        return <ContextMenuSheet title={menu.title} entries={entries} onClose={onClose} />;
    return (
        <ContextMenuPanel
            key={`${target.x},${target.y}`}
            label={menu.title}
            entries={entries}
            footer="Shift + right-click for the browser’s menu"
            at={{ left: `${target.x}px`, top: `${target.y}px` }}
            onClose={onClose}
        />
    );
}

console.assert(
    suggestTool('eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.sig')?.tool === 'jwt-decoder',
    'JWTs are spotted',
);
console.assert(suggestTool('{"a":1}')?.tool === 'json-studio', 'JSON is spotted');
console.assert(suggestTool('{oops') === undefined, 'broken JSON is not suggested');
