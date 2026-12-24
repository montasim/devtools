import { BookOpen01Icon, CpuIcon, Settings02Icon, SparklesIcon } from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';
import { useImperativeHandle, useState, type Ref } from 'react';

import { SpeechConsent } from '@/components/ui/speech-consent';
import { VoiceButton } from '@/components/ui/voice-button';
import { useDictation, useVoiceTyping } from '@/hooks/use-dictation';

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
import { SearchMore } from '@/components/shell/search-more';
import { downloadLine } from '@/components/ui/model-consent-dialog';
import { pagesFor } from '@/lib/app-routes';
import { matchTools, toolDescription, type ToolHit } from '@/lib/catalog';
import { useSearchMeaning } from '@/stores/search-meaning';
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
    return hitRows(matchTools(query, 40), onOpen);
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
    const voice = useDictation(setQuery);
    const voiceTyping = useVoiceTyping();
    useImperativeHandle(voiceTrigger, () => () => {
        setQuery('');
        voice.toggle('');
    });
    const typed = query.trim().length > 0;
    const close = () => {
        if (voice.listening) voice.toggle('');
        onOpenChange(false);
        setQuery('');
    };
    const openTool = (toolId: string, groupId: string) => {
        onTool(toolId, groupId);
        close();
    };
    const keywordHits = typed && !tools ? matchTools(query, 40) : [];
    const found: SearchRow[] = tools ?? hitRows(keywordHits, openTool);
    const shown = typed ? found : [];
    const hits = shown.length > 0;
    const pages = typed ? pagesFor(query) : [];
    const model = useSearchMeaning();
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
                        placeholder={
                            phone
                                ? 'Search tools and saved items'
                                : 'Search tools and saved items, or describe what to do…'
                        }
                        voice={
                            voiceTyping ? (
                                <VoiceButton
                                    dictation={voice}
                                    label="Search by voice"
                                    before={query}
                                />
                            ) : undefined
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
                        {pages.length ? (
                            <CommandGroup heading="Pages">
                                {pages.map((page) => (
                                    <CommandItem
                                        key={page.label}
                                        value={`page ${page.label}`}
                                        icon={page.icon}
                                        hue={ART_HUES.cyan}
                                        title={page.label}
                                        detail="Page"
                                        onSelect={() => {
                                            onPage?.(page.label);
                                            close();
                                        }}
                                    />
                                ))}
                            </CommandGroup>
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
                        {typed && !tools ? (
                            <SearchMore
                                query={query}
                                found={keywordHits}
                                onTool={openTool}
                                onAskAi={() => {
                                    onPage?.('AI workspace');
                                    close();
                                }}
                            />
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
                        status={
                            voice.note ||
                            (meaning || model.status === 'ready'
                                ? 'Search by meaning on'
                                : model.status === 'loading'
                                  ? model.download.stage
                                      ? `${model.download.stage}…`
                                      : `Downloading search by meaning · ${downloadLine(model.download)}`
                                  : 'Search by meaning off')
                        }
                        statusIcon={CpuIcon}
                    />
                </Command>
            </DialogContent>
            <SpeechConsent dictation={voice} />
        </Dialog>
    );
}
