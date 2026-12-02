import {
    ArrowRight01Icon,
    Cancel01Icon,
    LinkSquare02Icon,
    Menu01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { Link, type LinkProps } from '@tanstack/react-router';
import { Dialog as DialogPrimitive } from 'radix-ui';

import { DialogOverlay } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';

import { Logo } from './logo';

export interface NavItem {
    label: string;
    link: LinkProps;
    title: string;
    on: boolean;
}

const ROW =
    'flex h-11 items-center justify-between rounded-lg px-3 text-[15px] font-medium outline-hidden focus-visible:ring-2 focus-visible:ring-brand-500/40';

/**
 * Phones: the header's tabs behind a ☰ button, in a panel that slides in from the right.
 * Picking a tab closes it.
 */
export function NavDrawer({ items, support }: { items: NavItem[]; support: string }) {
    return (
        <DialogPrimitive.Root>
            <DialogPrimitive.Trigger
                aria-label="Open menu"
                data-guide="app-library"
                className="grid size-9 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-500 md:hidden dark:text-slate-300 dark:hover:bg-white/5"
            >
                <HugeiconsIcon icon={Menu01Icon} size={20} />
            </DialogPrimitive.Trigger>
            <DialogPrimitive.Portal>
                <DialogOverlay />
                <DialogPrimitive.Content
                    data-slot="nav-drawer"
                    aria-describedby={undefined}
                    className="fixed inset-y-3 right-3 z-50 flex w-[min(20rem,calc(100vw-1.5rem))] flex-col rounded-xl border border-slate-200 bg-white text-slate-800 shadow-2xl outline-none dark:border-white/10 dark:bg-zinc-900 dark:text-slate-100"
                >
                    <div className="flex h-14 shrink-0 items-center justify-between border-b border-slate-200 pr-2 pl-3 dark:border-white/10">
                        <DialogPrimitive.Close asChild>
                            <span className="flex">
                                <Logo />
                            </span>
                        </DialogPrimitive.Close>
                        <DialogPrimitive.Title className="sr-only">Menu</DialogPrimitive.Title>
                        <DialogPrimitive.Close
                            aria-label="Close menu"
                            className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-brand-500 dark:hover:bg-white/5"
                        >
                            <HugeiconsIcon icon={Cancel01Icon} size={18} />
                        </DialogPrimitive.Close>
                    </div>

                    <nav
                        aria-label="Main"
                        className="flex flex-1 flex-col gap-1 overflow-y-auto p-2"
                    >
                        {items.map((t) => (
                            <DialogPrimitive.Close key={t.label} asChild>
                                <Link
                                    {...t.link}
                                    title={t.title}
                                    aria-current={t.on ? 'page' : undefined}
                                    className={cn(
                                        ROW,
                                        t.on
                                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                                            : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5',
                                    )}
                                >
                                    {t.label}
                                    <HugeiconsIcon
                                        icon={ArrowRight01Icon}
                                        size={16}
                                        className="text-slate-400"
                                    />
                                </Link>
                            </DialogPrimitive.Close>
                        ))}
                    </nav>

                    <div className="shrink-0 border-t border-slate-200 p-2 dark:border-white/10">
                        <a
                            href={support}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={cn(
                                ROW,
                                'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/5',
                            )}
                        >
                            Support
                            <HugeiconsIcon
                                icon={LinkSquare02Icon}
                                size={16}
                                className="text-slate-400"
                            />
                        </a>
                    </div>
                </DialogPrimitive.Content>
            </DialogPrimitive.Portal>
        </DialogPrimitive.Root>
    );
}
