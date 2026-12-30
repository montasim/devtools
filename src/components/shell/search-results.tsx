import { BookOpen01Icon, Settings02Icon, SparklesIcon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import { SearchBest } from '@/components/shell/search-best';
import { SearchMore } from '@/components/shell/search-more';
import { SearchPages } from '@/components/shell/search-pages';
import { Badge } from '@/components/ui/badge';
import { CommandEmpty, CommandGroup, CommandItem, CommandList } from '@/components/ui/command';
import { matchTools, TOOL_TOTAL, toolDescription, type ToolHit } from '@/lib/catalog';
import { ART_HUES } from '@/lib/tool-art';
import { toolLook } from '@/lib/tool-look';
import { t } from '@/lib/language';

export type SearchRow = {
    id: string;
    icon: IconSvgElement;
    hue?: string;
    title: string;
    detail?: string;
    note?: string;
    shortcut?: string;
    onSelect?: () => void;
};

export type SearchExtras = {
    saved?: SearchRow[];
    answer?: SearchRow;
    pasted?: SearchRow;
    recent?: SearchRow[];
};

export function toolRows(query: string, onOpen: (toolId: string, groupId: string) => void) {
    return hitRows(matchTools(query, TOOL_TOTAL), onOpen);
}

export function hitRows(hits: ToolHit[], onOpen: (toolId: string, groupId: string) => void) {
    return hits.map(({ tool, group, section }) => ({
        id: tool.id,
        ...toolLook(tool, group.id, section.name),
        title: tool.name,
        detail: `${group.label} · ${section.name}`,
        note: toolDescription(tool.id),
        onSelect: () => onOpen(tool.id, group.id),
    }));
}

export function rows(list: SearchRow[]) {
    return list.map((row) => (
        <CommandItem
            key={row.id}
            value={row.id}
            icon={row.icon}
            hue={row.hue}
            title={row.title}
            detail={row.detail}
            note={row.note}
            shortcut={row.shortcut}
            onSelect={row.onSelect}
        />
    ));
}

export function SearchResults({
    query,
    tools,
    extras = {},
    onTool,
    onPage,
}: {
    query: string;
    tools?: SearchRow[];
    extras?: SearchExtras;
    onTool: (toolId: string, groupId: string) => void;
    onPage: (label: string) => void;
}) {
    const typed = query.trim().length > 0;
    const keywordHits = typed && !tools ? matchTools(query, TOOL_TOTAL) : [];
    const shown = typed ? (tools ?? hitRows(keywordHits, onTool)) : [];
    const hits = shown.length > 0;
    return (
        <CommandList>
            {typed ? (
                <CommandEmpty
                    title={t('Nothing matches “{{a}}”', { a: query.trim() })}
                    hint="Try a tool name like “resize”, or describe what you want to do."
                />
            ) : null}
            {typed && !tools ? <SearchBest query={query} onTool={onTool} /> : null}
            <SearchPages query={query} onPage={onPage} />
            {hits ? (
                <CommandGroup heading={t('Tools · {{a}}', { a: shown.length })}>
                    {rows(shown)}
                </CommandGroup>
            ) : null}
            {hits && extras.saved?.length ? (
                <CommandGroup heading={t('Saved')}>{rows(extras.saved)}</CommandGroup>
            ) : null}
            {hits && extras.answer ? (
                <CommandGroup
                    heading={
                        <>
                            {t('Answer from the guides')}
                            <Badge tone="ai" size="xs">
                                {t('AI')}
                            </Badge>
                        </>
                    }
                >
                    <CommandItem
                        value={extras.answer.id}
                        icon={extras.answer.icon}
                        title={extras.answer.title}
                        detail={extras.answer.detail}
                        stacked
                    />
                </CommandGroup>
            ) : null}
            {typed && !tools ? (
                <SearchMore
                    query={query}
                    found={keywordHits}
                    onTool={onTool}
                    onPage={onPage}
                    onAskAi={() => {
                        onPage('AI workspace');
                    }}
                />
            ) : null}
            {!typed && extras.pasted ? (
                <CommandGroup heading={t('Pasted input')}>{rows([extras.pasted])}</CommandGroup>
            ) : null}
            {!typed && extras.recent?.length ? (
                <CommandGroup heading={t('Recent')}>{rows(extras.recent)}</CommandGroup>
            ) : null}
            {typed ? null : (
                <CommandGroup heading={t('Jump to')}>
                    <CommandItem
                        value="ai"
                        icon={SparklesIcon}
                        hue={GROUP_HUES.ai}
                        title="AI workspace"
                        onSelect={() => onPage('AI workspace')}
                    />
                    <CommandItem
                        value="library"
                        icon={BookOpen01Icon}
                        hue={ART_HUES.amber}
                        title="Library"
                        onSelect={() => onPage('Library')}
                    />
                    <CommandItem
                        value="settings"
                        icon={Settings02Icon}
                        hue={ART_HUES.slate}
                        title="Settings"
                        onSelect={() => onPage('Settings')}
                    />
                </CommandGroup>
            )}
        </CommandList>
    );
}
