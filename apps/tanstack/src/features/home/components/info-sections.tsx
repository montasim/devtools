import {
    FileUploadIcon,
    KeyboardIcon,
    MagicWand01Icon,
    Share08Icon,
    Shield01Icon,
    UserBlock01Icon,
    ZapIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { ReactNode } from 'react';

import { Kbd } from '@/components/layout/search-command';
import { useModKey } from '@/components/layout/use-mod-key';

const STEPS: { icon: IconSvgElement; title: string; text: string }[] = [
    {
        icon: FileUploadIcon,
        title: '1. Paste or import',
        text: 'Type, paste, drop a file or load it from a URL.',
    },
    {
        icon: MagicWand01Icon,
        title: '2. Pick a task',
        text: 'Format, convert, validate. The result updates as you type.',
    },
    {
        icon: Share08Icon,
        title: '3. Copy, save or share',
        text: 'Keep it in My library, or send a read-only link.',
    },
];

/** How it works: three steps. */
export function HowItWorks() {
    return (
        <section className="border-y border-slate-200 bg-white dark:border-white/10 dark:bg-zinc-900">
            <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
                <h2 data-reveal className="text-lg font-semibold text-slate-900 dark:text-white">
                    How it works
                </h2>
                <ol className="mt-6 grid gap-6 sm:grid-cols-3">
                    {STEPS.map((s) => (
                        <li key={s.title} data-reveal className="flex gap-4">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/10 dark:text-brand-400">
                                <HugeiconsIcon icon={s.icon} size={20} />
                            </span>
                            <div>
                                <h3 className="font-semibold text-slate-900 dark:text-white">
                                    {s.title}
                                </h3>
                                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                                    {s.text}
                                </p>
                            </div>
                        </li>
                    ))}
                </ol>
            </div>
        </section>
    );
}

/** Why DevTools: four reasons. */
export function WhySection() {
    const mod = useModKey();
    const reasons: { icon: IconSvgElement; title: string; text: ReactNode }[] = [
        {
            icon: Shield01Icon,
            title: 'Private',
            text: 'Everything runs in your browser. Your data isn’t uploaded.',
        },
        {
            icon: ZapIcon,
            title: 'Instant',
            text: 'No loading spinners. Results appear as you type.',
        },
        {
            icon: UserBlock01Icon,
            title: 'No account',
            text: 'Free to use. Nothing to sign up for.',
        },
        {
            icon: KeyboardIcon,
            title: 'Keyboard-first',
            text: (
                <>
                    Press <Kbd>{mod}</Kbd> <Kbd>K</Kbd> to jump to any tool.
                </>
            ),
        },
    ];
    return (
        <section className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <h2 data-reveal className="text-lg font-semibold text-slate-900 dark:text-white">
                Why DevTools
            </h2>
            <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {reasons.map((r) => (
                    <li
                        key={r.title}
                        data-reveal
                        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-white/10 dark:bg-zinc-900"
                    >
                        <HugeiconsIcon
                            icon={r.icon}
                            size={24}
                            className="text-brand-600 dark:text-brand-400"
                        />
                        <h3 className="mt-3 font-semibold text-slate-900 dark:text-white">
                            {r.title}
                        </h3>
                        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{r.text}</p>
                    </li>
                ))}
            </ul>
        </section>
    );
}
