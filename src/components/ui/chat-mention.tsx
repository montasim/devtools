import { HugeiconsIcon } from '@hugeicons/react';
import type { CSSProperties, ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type { MentionTool } from '@/hooks/use-mention-tools';
import { t } from '@/lib/language';

export function ChatMention({
    id,
    tools,
    active,
    onPick,
    onHover,
    empty,
}: {
    id: string;
    tools: MentionTool[];
    active: number;
    onPick: (at: number) => void;
    onHover: (at: number) => void;
    empty: ReactNode;
}) {
    return (
        <div className="absolute inset-x-0 bottom-full z-20 mb-2 overflow-hidden rounded-xl border border-border bg-popover text-popover-foreground shadow-[0_12px_32px_-12px_rgb(0_0_0/0.35)] motion-safe:animate-in motion-safe:duration-150 motion-safe:fade-in-0 motion-safe:slide-in-from-bottom-1">
            {tools.length ? (
                <ul
                    id={id}
                    role="listbox"
                    aria-label={t('Tools')}
                    className="grid max-h-72 gap-0.5 overflow-y-auto p-1"
                >
                    {tools.map((tool, at) => (
                        <li
                            key={tool.id}
                            id={`${id}-${at}`}
                            role="option"
                            aria-selected={at === active}
                            onMouseDown={(event) => event.preventDefault()}
                            onMouseMove={() => (at === active ? undefined : onHover(at))}
                            onClick={() => onPick(at)}
                            style={{ animationDelay: `${Math.min(at, 8) * 30}ms` }}
                            className={cn(
                                'flex min-h-11 cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:fill-mode-both motion-safe:slide-in-from-bottom-1',
                                at === active && 'bg-secondary',
                            )}
                        >
                            <span
                                style={{ '--hue': tool.hue ?? 'var(--primary)' } as CSSProperties}
                                className="grid size-7 flex-none place-items-center rounded-lg bg-[linear-gradient(145deg,color-mix(in_srgb,var(--hue)_78%,#fff),var(--hue))] text-white [&>svg]:size-4"
                            >
                                <HugeiconsIcon icon={tool.icon} />
                            </span>
                            <span className="grid min-w-0 flex-1">
                                <span className="truncate text-sm font-semibold">
                                    {t(tool.name)}
                                </span>
                                <span className="truncate text-xs text-muted-foreground">
                                    {t(tool.detail)}
                                </span>
                            </span>
                            {tool.meaning ? (
                                <Badge tone="ai" size="xs">
                                    {t('AI')}
                                </Badge>
                            ) : null}
                        </li>
                    ))}
                </ul>
            ) : (
                <div
                    id={id}
                    role="status"
                    className="grid gap-2 p-3 text-sm [&>button]:justify-self-start"
                >
                    {t(empty)}
                </div>
            )}
        </div>
    );
}
