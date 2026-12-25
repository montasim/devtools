import { useId, useState } from 'react';

import { Badge } from '@/components/ui/badge';
import { t } from '@/lib/language';

export function LanguageChips({ languages, limit = 6 }: { languages: string[]; limit?: number }) {
    const [all, setAll] = useState(false);
    const list = useId();
    const shown = all ? languages : languages.slice(0, limit);
    const hidden = languages.length - shown.length;
    return (
        <div className="grid gap-1.5">
            <span className="text-xs text-muted-foreground">
                {t('Translates between any two of these')} {languages.length} {t('languages')}
            </span>
            <ul
                id={list}
                aria-label={t('{{a}} supported languages', { a: languages.length })}
                className="m-0 flex list-none flex-wrap items-center gap-1 p-0"
            >
                {shown.map((name, index) => (
                    <li
                        key={name}
                        className="motion-safe:animate-in motion-safe:duration-200 motion-safe:fade-in-0 motion-safe:fill-mode-both motion-safe:zoom-in-95"
                        style={{ animationDelay: `${Math.max(0, index - limit) * 12}ms` }}
                    >
                        <Badge size="xs">{t(name)}</Badge>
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
                            {all ? t('Show fewer') : t('+{{a}} more', { a: hidden })}
                        </button>
                    </li>
                ) : null}
            </ul>
        </div>
    );
}
