import {
    ClipboardIcon,
    Copy01Icon,
    Bookmark01Icon,
    Delete02Icon,
    Download01Icon,
    FileUploadIcon,
    Share08Icon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type ReactNode, useRef } from 'react';
import { toast } from 'sonner';

import { useModKey } from '@/components/layout/use-mod-key';
import { runShortcut } from '@/components/layout/shortcuts';
import {
    ContextMenu,
    ContextMenuContent,
    ContextMenuFooter,
    ContextMenuItem,
    ContextMenuSeparator,
    ContextMenuSub,
    ContextMenuSubContent,
    ContextMenuSubTrigger,
    ContextMenuTrigger,
} from '@/components/ui/context-menu';
import { aiPrompt, useAiProviders } from '@/features/share/ai-prompt';
import { useAiPromptHandoff } from '@/features/share/components/ai-prompt-handoff';
import { useCopy } from '@/hooks/use-copy';

const icon = (i: typeof Copy01Icon) => <HugeiconsIcon icon={i} />;

/** Presses a key combination the workspace already handles (⌘O import, ⌘S save). */
const press = (key: string) =>
    window.dispatchEvent(new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true }));

/**
 * The spec's right-click menu for the input and result areas: what you can do with what is under
 * the pointer, each with its shortcut. Shift + right-click keeps the browser's own menu.
 * - input: Paste, Open a file…, Clear the input, Work with AI
 * - result: Copy, Download, Save to Library…, Share a link…, Work with AI (none while it is empty)
 */
export function PaneMenu({
    children,
    kind,
    text,
    source,
    onChange,
}: {
    children: ReactNode;
    kind: 'input' | 'result';
    text: string;
    /** What the AI prompt calls the page ("JSON · Format"); no Work with AI without it. */
    source?: string;
    /** The input's setter: Paste and Clear need it. */
    onChange?: (value: string) => void;
}) {
    const providers = useAiProviders();
    const handoff = useAiPromptHandoff();
    const { copy } = useCopy();
    const mod = useModKey();
    const k = (...keys: string[]) => keys.map((x) => (x === 'mod' ? mod : x)).join(' ');
    const empty = !text.trim();

    const paste = async (target: HTMLElement | null) => {
        try {
            const clip = await navigator.clipboard.readText();
            const area = target?.querySelector('textarea');
            if (area) {
                area.focus();
                area.setRangeText(clip, area.selectionStart, area.selectionEnd, 'end');
                onChange?.(area.value);
            } else onChange?.(text + clip);
        } catch {
            toast.error(`Could not read the clipboard — click in the input and press ${mod} V`);
        }
    };

    const trigger = useRef<HTMLSpanElement>(null);
    return (
        <ContextMenu modal={false}>
            <ContextMenuTrigger
                ref={trigger}
                disabled={kind === 'result' && empty}
                onContextMenuCapture={(event) => {
                    // Shift + right-click still opens the browser's editing menu.
                    if (event.shiftKey && event.button === 2) event.stopPropagation();
                }}
                className="relative flex min-h-0 min-w-0 flex-1 flex-col"
            >
                {children}
            </ContextMenuTrigger>
            <ContextMenuContent
                aria-label={kind === 'input' ? 'Input area' : 'Result area'}
                collisionPadding={12}
            >
                {kind === 'input' ? (
                    <>
                        {onChange && (
                            <ContextMenuItem
                                icon={icon(ClipboardIcon)}
                                shortcut={k('mod', 'V')}
                                onSelect={() => void paste(trigger.current)}
                            >
                                Paste
                            </ContextMenuItem>
                        )}
                        <ContextMenuItem
                            icon={icon(FileUploadIcon)}
                            shortcut={k('mod', 'O')}
                            onSelect={() => press('o')}
                        >
                            Open a file…
                        </ContextMenuItem>
                        {onChange && (
                            <ContextMenuItem
                                icon={icon(Delete02Icon)}
                                disabled={empty}
                                onSelect={() => onChange('')}
                            >
                                Clear the input
                            </ContextMenuItem>
                        )}
                    </>
                ) : (
                    <>
                        <ContextMenuItem
                            icon={icon(Copy01Icon)}
                            shortcut={k('mod', mod === '⌘' ? '⇧' : 'Shift', 'C')}
                            onSelect={() => void copy(text)}
                        >
                            Copy
                        </ContextMenuItem>
                        <ContextMenuItem
                            icon={icon(Download01Icon)}
                            shortcut="D"
                            onSelect={() => runShortcut('download')}
                        >
                            Download
                        </ContextMenuItem>
                        <ContextMenuSeparator />
                        <ContextMenuItem
                            icon={icon(Bookmark01Icon)}
                            shortcut={k('mod', 'S')}
                            onSelect={() => press('s')}
                        >
                            Save to Library…
                        </ContextMenuItem>
                        <ContextMenuItem
                            icon={icon(Share08Icon)}
                            shortcut="L"
                            onSelect={() => runShortcut('share')}
                        >
                            Share a link…
                        </ContextMenuItem>
                    </>
                )}
                {source && !empty && (
                    <>
                        <ContextMenuSeparator />
                        <ContextMenuSub>
                            <ContextMenuSubTrigger icon={icon(SparklesIcon)}>
                                Work with AI
                            </ContextMenuSubTrigger>
                            <ContextMenuSubContent>
                                {providers.map((provider) => (
                                    <ContextMenuItem
                                        key={provider.id}
                                        icon={<HugeiconsIcon icon={provider.icon} />}
                                        onSelect={() =>
                                            handoff.open(provider, aiPrompt('', source, text, kind))
                                        }
                                    >
                                        {provider.label}
                                    </ContextMenuItem>
                                ))}
                            </ContextMenuSubContent>
                        </ContextMenuSub>
                    </>
                )}
                <ContextMenuFooter>Shift + right-click for the browser’s menu</ContextMenuFooter>
            </ContextMenuContent>
            {handoff.dialog}
        </ContextMenu>
    );
}
