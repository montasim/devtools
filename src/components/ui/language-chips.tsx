import { useId, useState } from 'react';

import { Badge } from '@/components/ui/badge';

export function LanguageChips({ languages, limit = 6 }: { languages: string[]; limit?: number }) {
    const [all, setAll] = useState(false);
    const list = useId();
    const shown = all ? languages : languages.slice(0, limit);
    const hidden = languages.length - shown.length;
    return (
        <div className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">
                Translates between any two of these {languages.length} languages
            </span>
            <ul
                id={list}
                aria-label={`${languages.length} supported languages`}
                className="m-0 flex list-none flex-wrap items-center gap-1 p-0"
            >
                {shown.map((name, index) => (
                    <li
                        key={name}
                        className="motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:fill-mode-both motion-safe:zoom-in-95"
                        style={{ animationDelay: `${Math.max(0, index - limit) * 12}ms` }}
                    >
                        <Badge size="xs">{name}</Badge>
                    </li>
                ))}
                {languages.length > limit ? (
                    <li>
                        <button
                            type="button"
                            aria-expanded={all}
                            aria-controls={list}
                            onClick={() => setAll(!all)}
                            className="inline-flex h-[18px] cursor-pointer items-center rounded-full px-2 text-label font-medium text-primary-text outline-none hover:bg-primary-soft focus-visible:outline-2 focus-visible:outline-primary"
                        >
                            {all ? 'Show fewer' : `+${hidden} more`}
                        </button>
                    </li>
                ) : null}
            </ul>
        </div>
    );
}
