import { Cancel01Icon, SparklesIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';

import { Button } from '@/components/ui/button';
import { useSetting } from '@/features/settings/app-settings';
import { usePreference } from '@/features/utilities/preferences';

/** This update's notes: change the id with each update so the card shows once more. */
const UPDATE = {
    id: '2026-12-redesign',
    items: [
        ['A new look', 'Search first on Home, flush workspaces and a lighter sidebar.'],
        ['How it decided', 'The AI workspace shows the steps and scores behind each proposal.'],
        ['More settings', 'Update results, notices, editor key bindings and more in Settings.'],
    ],
} as const;

/** Settings → Show what’s new after an update: a short card on Home, once per update. */
export function WhatsNew() {
    const [show] = useSetting('whats-new');
    const [seen, setSeen] = usePreference<string>('home.whats-new-seen', '');
    if (!show || seen === UPDATE.id) return null;
    return (
        <section
            aria-label="What’s new"
            className="relative grid gap-2 rounded-xl border border-line bg-surface p-4"
        >
            <h2 className="flex items-center gap-2 text-sm font-semibold text-ink">
                <HugeiconsIcon icon={SparklesIcon} size={16} className="text-brand" />
                What’s new
            </h2>
            <ul className="grid gap-1.5 sm:grid-cols-3 sm:gap-4">
                {UPDATE.items.map(([title, text]) => (
                    <li key={title} className="text-[13px] text-subtle">
                        <b className="block font-medium text-ink">{title}</b>
                        {text}
                    </li>
                ))}
            </ul>
            <Button
                variant="ghost"
                size="icon-sm"
                aria-label="Close what’s new"
                onClick={() => setSeen(UPDATE.id)}
                className="absolute top-2 right-2"
            >
                <HugeiconsIcon icon={Cancel01Icon} />
            </Button>
        </section>
    );
}
