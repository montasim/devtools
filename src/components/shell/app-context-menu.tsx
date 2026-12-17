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
} from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';

import {
    ContextMenuPanel,
    ContextMenuSheet,
    type ContextMenuEntry,
} from '@/components/ui/overlays';
import { useFavourites } from '@/hooks/use-favourites';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { findTool } from '@/lib/catalog';
import { toolLook } from '@/lib/tool-look';

export type ContextTarget =
    | { kind: 'selection'; text: string; x: number; y: number }
    | { kind: 'input'; element: HTMLElement; x: number; y: number }
    | { kind: 'tool'; id: string; x: number; y: number }
    | { kind: 'page'; x: number; y: number };

const FIELDS =
    'input:not([type=checkbox]):not([type=radio]):not([type=range]),textarea,[contenteditable=""],[contenteditable=true]';

export function contextTarget(event: {
    target: EventTarget | null;
    clientX: number;
    clientY: number;
}): ContextTarget {
    const at = { x: event.clientX, y: event.clientY };
    const element = event.target instanceof Element ? event.target : null;
    const field = element?.closest<HTMLElement>(FIELDS);
    if (field) return { kind: 'input', element: field, ...at };
    const text = window.getSelection()?.toString().trim() ?? '';
    if (text) return { kind: 'selection', text, ...at };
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

function copyText(text: string) {
    void navigator.clipboard.writeText(text);
}

function edit(
    element: HTMLElement,
    command: 'cut' | 'copy' | 'selectAll' | 'delete',
    text?: string,
) {
    element.focus();
    if (command === 'delete') {
        document.execCommand('selectAll');
        document.execCommand('delete');
        return;
    }
    document.execCommand(command, false, text);
}

function paste(element: HTMLElement) {
    void navigator.clipboard.readText().then((text) => {
        element.focus();
        document.execCommand('insertText', false, text);
    });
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
                onSelect?.();
            },
        };
    });
}

export function AppContextMenu({
    target,
    size,
    toolId,
    openSearch,
    onClose,
}: {
    target: ContextTarget;
    size: WorkspaceSize;
    toolId?: string;
    openSearch: (query?: string) => void;
    onClose: () => void;
}) {
    const navigate = useNavigate();
    const favourites = useFavourites();
    const openTool = (id: string) =>
        void navigate({ to: '/tools/$toolId', params: { toolId: id } });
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
        label: favourites.has(id) ? 'Remove from Favourites' : 'Add to Favourites',
        onSelect: () => favourites.toggle(id),
    });
    const favouriteTools = favourites.ids.flatMap((id) => findTool(id) ?? []);
    const openFavourite: ContextMenuEntry = {
        icon: StarIcon,
        label: 'Favourites',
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
                    { heading: `“${preview}” · ${text.length} characters` },
                    ...(hint && findTool(hint.tool)
                        ? [
                              {
                                  icon: SquareUnlock01Icon,
                                  smart: hint.label,
                                  detail: `Open it in ${findTool(hint.tool)?.tool.name}`,
                                  onSelect: () => openTool(hint.tool),
                              },
                          ]
                        : []),
                    {
                        icon: Copy01Icon,
                        label: 'Copy',
                        shortcut: '⌘ C',
                        onSelect: () => copyText(text),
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
                                  onSelect: () => openTool('character-counter'),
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
            return {
                title: 'Input area',
                entries: [
                    {
                        icon: ClipboardIcon,
                        label: 'Paste',
                        shortcut: '⌘ V',
                        onSelect: () => paste(element),
                    },
                    {
                        icon: Scissor01Icon,
                        label: 'Cut',
                        shortcut: '⌘ X',
                        onSelect: () => edit(element, 'cut'),
                    },
                    {
                        icon: Copy01Icon,
                        label: 'Copy',
                        shortcut: '⌘ C',
                        onSelect: () => edit(element, 'copy'),
                    },
                    {
                        icon: TextSelectionIcon,
                        label: 'Select all',
                        shortcut: '⌘ A',
                        onSelect: () => edit(element, 'selectAll'),
                    },
                    { icon: EraserIcon, label: 'Clear', onSelect: () => edit(element, 'delete') },
                    'separator',
                    findATool,
                    askAi,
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
                        onSelect: () => copyText(toolLink(id)),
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
                    onSelect: () => copyText(window.location.href),
                },
                ...(toolId
                    ? [
                          {
                              icon: CodeIcon,
                              label: 'Copy the tool’s ID',
                              onSelect: () => copyText(toolId),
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
