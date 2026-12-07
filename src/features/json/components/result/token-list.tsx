import { NoMatches } from './states';

const MAX_VISIBLE = 500;

export function TokenList({
    items,
    label,
    empty = 'Enter text with matching tokens.',
}: {
    items: string[];
    label: string;
    empty?: string;
}) {
    if (!items.length) return <NoMatches>{empty}</NoMatches>;
    const visible = items.slice(0, MAX_VISIBLE);
    return (
        <div className="p-4">
            {visible.length < items.length && (
                <p className="mb-3 text-sm text-slate-600 dark:text-slate-400">
                    Showing {visible.length} of {items.length}. Copy and Download include all
                    matches.
                </p>
            )}
            <ul className="sec-cascade flex flex-wrap gap-2" aria-label={label}>
                {visible.map((item, index) => (
                    <li
                        key={index}
                        className="min-w-0 rounded-full border border-brand-100 bg-brand-50 px-3 py-1 text-sm wrap-anywhere text-brand-800 dark:border-white/10 dark:bg-brand-500/10 dark:text-brand-200"
                    >
                        {item}
                    </li>
                ))}
            </ul>
        </div>
    );
}
