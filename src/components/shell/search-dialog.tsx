import {
    Mic01Icon,
    BookOpen01Icon,
    CpuIcon,
    Settings02Icon,
    SparklesIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useImperativeHandle, useState, type Ref } from 'react';

import { useVoiceInput } from '@/hooks/use-voice-input';

import { Badge } from '@/components/ui/badge';
import {
    Command,
    CommandEmpty,
    CommandFooter,
    CommandGroup,
    CommandInput,
    CommandItem,
    CommandList,
} from '@/components/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { GROUP_HUES } from '@/components/app-pages/home-data';
import { searchTools, toolDescription } from '@/lib/catalog';
import { ART_HUES } from '@/lib/tool-art';
import { toolLook } from '@/lib/tool-look';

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

type SearchDialogProps = {
    voiceTrigger?: Ref<() => void>;
    open: boolean;
    phone: boolean;
    onOpenChange: (open: boolean) => void;
    onTool: (toolId: string, groupId: string) => void;
    onPage?: (label: string) => void;
    initialQuery?: string;
    tools?: SearchRow[];
    extras?: SearchExtras;
    meaning?: boolean;
};

export function toolRows(query: string, onOpen: (toolId: string, groupId: string) => void) {
    return searchTools(query).map(({ tool, group, section }) => ({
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

export function SearchDialog({
    open,
    phone,
    onOpenChange,
    onTool,
    onPage,
    voiceTrigger,
    initialQuery = '',
    tools,
    extras = {},
    meaning = false,
}: SearchDialogProps) {
    const [query, setQuery] = useState(initialQuery);
    const voice = useVoiceInput(setQuery);
    useImperativeHandle(voiceTrigger, () => () => {
        setQuery('');
        voice.toggle();
    });
    const typed = query.trim().length > 0;
    const close = () => {
        if (voice.listening) voice.toggle();
        onOpenChange(false);
        setQuery('');
    };
    const found: SearchRow[] =
        tools ??
        toolRows(query, (toolId, groupId) => {
            onTool(toolId, groupId);
            close();
        });
    const shown = typed ? found : [];
    const hits = shown.length > 0;
    return (
        <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
            <DialogContent
                placement={phone ? 'bottom' : 'center'}
                width="wide"
                showCloseButton={false}
                aria-describedby={undefined}
            >
                <DialogTitle hidden>Search</DialogTitle>
                <Command shouldFilter={false} loop>
                    <CommandInput
                        value={query}
                        onValueChange={setQuery}
                        placeholder="Search tools and saved items, or describe what to do…"
                        action={
                            voice.supported
                                ? {
                                      icon: Mic01Icon,
                                      label: voice.listening ? 'Stop listening' : 'Search by voice',
                                      active: voice.listening,
                                      onClick: voice.toggle,
                                  }
                                : undefined
                        }
                        hint="Esc"
                    />
                    <CommandList>
                        {typed ? (
                            <CommandEmpty
                                title={`Nothing matches “${query.trim()}”`}
                                hint="Try a tool name like “resize”, or describe what you want to do."
                            />
                        ) : null}
                        {hits ? (
                            <CommandGroup heading={`Tools · ${shown.length}`} scroll="short">
                                {rows(shown)}
                            </CommandGroup>
                        ) : null}
                        {hits && extras.saved?.length ? (
                            <CommandGroup heading="Saved">{rows(extras.saved)}</CommandGroup>
                        ) : null}
                        {hits && extras.answer ? (
                            <CommandGroup
                                heading={
                                    <>
                                        Answer from the guides
                                        <Badge tone="ai" size="xs">
                                            AI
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
                        {!typed && extras.pasted ? (
                            <CommandGroup heading="Pasted input">
                                {rows([extras.pasted])}
                            </CommandGroup>
                        ) : null}
                        {!typed && extras.recent?.length ? (
                            <CommandGroup heading="Recent">{rows(extras.recent)}</CommandGroup>
                        ) : null}
                        {typed ? null : (
                            <CommandGroup heading="Jump to">
                                <CommandItem
                                    value="ai"
                                    icon={SparklesIcon}
                                    hue={GROUP_HUES.ai}
                                    title="AI workspace"
                                    onSelect={() => onPage?.('AI workspace')}
                                />
                                <CommandItem
                                    value="library"
                                    icon={BookOpen01Icon}
                                    hue={ART_HUES.amber}
                                    title="Library"
                                    onSelect={() => onPage?.('Library')}
                                />
                                <CommandItem
                                    value="settings"
                                    icon={Settings02Icon}
                                    hue={ART_HUES.slate}
                                    title="Settings"
                                    onSelect={() => onPage?.('Settings')}
                                />
                            </CommandGroup>
                        )}
                    </CommandList>
                    <CommandFooter
                        hints={['↑↓ move', '↵ open', '⌘↵ open in a new tab']}
                        status={meaning ? 'Search by meaning on' : 'Search by meaning off'}
                        statusIcon={CpuIcon}
                    />
                </Command>
            </DialogContent>
        </Dialog>
    );
}
