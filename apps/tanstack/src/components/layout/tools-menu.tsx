import { ArrowDown01Icon, Search01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type KeyboardEvent, useRef, useState } from 'react';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ToolLink } from '@/features/catalog/tool-link';
import { CATALOG, type CatalogTool, TOOL_COUNT } from '@/features/catalog/tools';

const query = (t: CatalogTool, group: string) =>
    `${t.name} ${t.description} ${group}`.toLowerCase();

/**
 * "All tools ▾" in the breadcrumb (prototype app.js → setupToolsMenu): a filter and every tool in four columns,
 * each an icon, name and one-line description; the current tool is highlighted. ↑/↓ move between the filter and
 * the tools, Enter in the filter opens the first match, Esc closes.
 */
export function ToolsMenu({ current }: { current?: string }) {
    const [open, setOpen] = useState(false);
    const [filter, setFilter] = useState('');
    const inputRef = useRef<HTMLInputElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);

    const q = filter.trim().toLowerCase();
    const visible = (t: CatalogTool, group: string) => !q || query(t, group).includes(q);
    const any = CATALOG.some((g) => g.items.some((t) => visible(t, g.group)));

    const onOpenChange = (on: boolean) => {
        setOpen(on);
        if (on) setFilter('');
    };

    const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
        const list = [
            ...(contentRef.current?.querySelectorAll<HTMLAnchorElement>(
                '[data-tool-item]:not([hidden])',
            ) ?? []),
        ];
        const active = document.activeElement;
        const i = list.findIndex((a) => a === active);
        if (e.key === 'Enter' && active === inputRef.current && list[0]) {
            e.preventDefault();
            list[0].click();
        }
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
            e.preventDefault();
            const next = e.key === 'ArrowDown' ? (i < 0 ? 0 : i + 1) : i - 1;
            if (next < 0) inputRef.current?.focus();
            else list[Math.min(next, list.length - 1)]?.focus();
        }
    };

    return (
        <Popover open={open} onOpenChange={onOpenChange}>
            <PopoverTrigger
                aria-haspopup="true"
                title="Open a tool"
                className="inline-flex items-center gap-1 rounded-md px-1.5 py-1 hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5 dark:hover:text-white"
            >
                All tools
                <HugeiconsIcon icon={ArrowDown01Icon} size={12} className="text-slate-400" />
            </PopoverTrigger>
            <PopoverContent
                ref={contentRef}
                data-tools-menu
                role="menu"
                aria-label="All tools"
                sideOffset={8}
                onOpenAutoFocus={(e) => {
                    e.preventDefault();
                    inputRef.current?.focus();
                }}
                onKeyDown={onKeyDown}
                className="w-[min(calc(100vw-1.5rem),1040px)]"
            >
                <div className="flex items-center gap-2 border-b border-slate-100 p-2 dark:border-white/5">
                    <label className="relative flex-1">
                        <span className="sr-only">Filter tools</span>
                        <HugeiconsIcon
                            icon={Search01Icon}
                            size={16}
                            className="absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400"
                        />
                        <input
                            ref={inputRef}
                            type="search"
                            value={filter}
                            onChange={(e) => setFilter(e.target.value)}
                            placeholder={`Filter ${TOOL_COUNT} tools…`}
                            className="h-9 w-full rounded-lg border border-slate-200 bg-slate-50 pr-3 pl-8 text-sm outline-hidden focus:border-brand-500 focus:ring-2 focus:ring-brand-500/30 dark:border-white/10 dark:bg-white/5"
                        />
                    </label>
                </div>
                <div className="max-h-[min(70vh,560px)] overflow-y-auto p-2">
                    <div className="columns-1 gap-2 sm:columns-2 lg:columns-4">
                        {CATALOG.map((g) => (
                            <div
                                key={g.group}
                                role="group"
                                aria-label={g.group}
                                data-tools-group
                                hidden={!g.items.some((t) => visible(t, g.group))}
                                className="mb-3 break-inside-avoid space-y-1"
                            >
                                <p className="mb-1 px-2 pt-1 text-[11px] font-semibold tracking-wider text-slate-400 uppercase dark:text-slate-500">
                                    {g.group}
                                </p>
                                {g.items.map((t) => (
                                    <ToolLink
                                        key={t.name}
                                        tool={t}
                                        role="menuitem"
                                        data-tool-item
                                        title={t.description}
                                        hidden={!visible(t, g.group)}
                                        aria-current={t.name === current ? 'page' : undefined}
                                        onClick={() => {
                                            if (t.route) setOpen(false);
                                        }}
                                        className="group flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm outline-hidden hover:bg-slate-100 focus-visible:bg-slate-100 aria-[current=page]:bg-brand-50 dark:hover:bg-white/5 dark:focus-visible:bg-white/5 dark:aria-[current=page]:bg-brand-500/10"
                                    >
                                        <HugeiconsIcon
                                            icon={t.icon}
                                            size={16}
                                            className="shrink-0 text-slate-500 group-aria-[current=page]:text-brand-600 dark:text-slate-400 dark:group-aria-[current=page]:text-brand-400"
                                        />
                                        <span className="min-w-0">
                                            <span className="block truncate text-slate-800 group-aria-[current=page]:text-brand-700 dark:text-slate-200 dark:group-aria-[current=page]:text-brand-300">
                                                {t.name}
                                            </span>
                                            <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                                                {t.description}
                                            </span>
                                        </span>
                                    </ToolLink>
                                ))}
                            </div>
                        ))}
                    </div>
                    {/* Nothing matches: the same state as elsewhere, sized for the menu */}
                    <div hidden={any} className="px-3 py-8 text-center">
                        <span className="mx-auto grid size-10 place-items-center rounded-xl bg-slate-100 text-slate-500 dark:bg-white/5 dark:text-slate-400">
                            <HugeiconsIcon icon={Search01Icon} size={18} />
                        </span>
                        <p className="mt-3 text-sm font-semibold text-slate-900 dark:text-white">
                            No tools match
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                            Try a shorter word, like “json” or “hash”.
                        </p>
                    </div>
                </div>
            </PopoverContent>
        </Popover>
    );
}
