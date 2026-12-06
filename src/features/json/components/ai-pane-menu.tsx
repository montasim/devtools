import { HugeiconsIcon } from '@hugeicons/react';
import { ContextMenu } from 'radix-ui';
import type { ReactNode } from 'react';

import { AI_PROVIDERS, aiPrompt } from '@/features/share/ai-prompt';
import { useAiPromptHandoff } from '@/features/share/components/ai-prompt-handoff';

export function AiPaneMenu({
    children,
    source,
    text,
    kind,
}: {
    children: ReactNode;
    source: string;
    text: string;
    kind: 'input' | 'result';
}) {
    const handoff = useAiPromptHandoff();
    return (
        <ContextMenu.Root modal={false}>
            <ContextMenu.Trigger
                disabled={!text.trim()}
                onContextMenuCapture={(event) => {
                    // Shift + right-click still opens the browser's editing menu.
                    if (event.shiftKey && event.button === 2) event.stopPropagation();
                }}
                className="relative flex min-h-0 min-w-0 flex-1 flex-col"
            >
                {children}
            </ContextMenu.Trigger>
            <ContextMenu.Portal>
                <ContextMenu.Content
                    aria-label={`Work with AI on ${kind}`}
                    collisionPadding={12}
                    className="z-50 max-h-(--radix-context-menu-content-available-height) min-w-52 overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-sm text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                >
                    {AI_PROVIDERS.map((provider) => (
                        <ContextMenu.Item
                            key={provider.id}
                            onSelect={() =>
                                handoff.open(provider, aiPrompt('', source, text, kind))
                            }
                            className="flex cursor-pointer items-center gap-2.5 rounded-lg px-3 py-2 outline-none select-none data-highlighted:bg-slate-100 dark:data-highlighted:bg-white/5"
                        >
                            <HugeiconsIcon icon={provider.icon} size={16} className="shrink-0" />
                            Work with {provider.label}
                        </ContextMenu.Item>
                    ))}
                </ContextMenu.Content>
            </ContextMenu.Portal>
            {handoff.dialog}
        </ContextMenu.Root>
    );
}
