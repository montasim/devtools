import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { cn } from '@/lib/utils';

export function StatCard({
    label,
    value,
    icon,
}: {
    label: string;
    value: ReactNode;
    icon: IconSvgElement;
}) {
    return (
        <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
            <p className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                <HugeiconsIcon icon={icon} size={12} />
                {label}
            </p>
            <p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{value}</p>
        </div>
    );
}

const BANNER = {
    brand: {
        box: 'border-brand-200 bg-brand-50 dark:border-brand-500/30 dark:bg-brand-500/10',
        icon: 'text-brand-600 dark:text-brand-400',
        title: 'text-brand-800 dark:text-brand-200',
        body: 'text-brand-700/90 dark:text-brand-300/90',
    },
    rose: {
        box: 'border-rose-200 bg-rose-50 dark:border-rose-500/30 dark:bg-rose-500/10',
        icon: 'text-rose-600 dark:text-rose-400',
        title: 'text-rose-800 dark:text-rose-200',
        body: 'mt-0.5 text-rose-700 dark:text-rose-300',
    },
} as const;

/** Tinted banner: green "all good" (Validate, Schema check) or red "not valid yet" (Validate with an error). */
export function SuccessBanner({
    title,
    body,
    icon,
    tone = 'brand',
    align = 'center',
    children,
}: {
    title: string;
    body: ReactNode;
    icon: IconSvgElement;
    tone?: keyof typeof BANNER;
    align?: 'center' | 'start';
    children?: ReactNode;
}) {
    const t = BANNER[tone];
    return (
        <div
            className={cn(
                'flex gap-3 rounded-xl border p-4',
                align === 'center' ? 'items-center' : 'items-start',
                t.box,
            )}
        >
            <HugeiconsIcon icon={icon} size={24} className={cn('shrink-0', t.icon)} />
            <div>
                <p className={cn('font-semibold', t.title)}>{title}</p>
                <p className={cn('text-sm', t.body)}>{body}</p>
                {children}
            </div>
        </div>
    );
}
