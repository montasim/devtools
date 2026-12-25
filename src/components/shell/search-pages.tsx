import { CommandGroup, CommandItem } from '@/components/ui/command';
import { pagesFor, type PageLabel } from '@/lib/app-routes';
import { ART_HUES } from '@/lib/tool-art';
import { t } from '@/lib/language';

export function SearchPages({
    query,
    onPage,
}: {
    query: string;
    onPage: (label: PageLabel) => void;
}) {
    const pages = pagesFor(query);
    if (!pages.length) return null;
    return (
        <CommandGroup heading={t('Pages')}>
            {pages.map((page) => (
                <CommandItem
                    key={page.label}
                    value={`page ${page.label}`}
                    icon={page.icon}
                    hue={ART_HUES.cyan}
                    title={page.label}
                    detail="Page"
                    onSelect={() => onPage(page.label)}
                />
            ))}
        </CommandGroup>
    );
}
