import { SpeechConsent } from '@/components/ui/speech-consent';
import { VoiceButton } from '@/components/ui/voice-button';
import { useDictation, useVoiceTyping } from '@/hooks/use-dictation';
import {
    BracesIcon,
    File01Icon,
    Image01Icon,
    Invoice01Icon,
    MagicWand01Icon,
    Mic01Icon,
    Pdf01Icon,
    Search01Icon,
    Shield01Icon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import { useNavigate } from '@tanstack/react-router';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { matchTools, TOOL_TOTAL } from '@/lib/catalog';
import { dropQuery, opensFile } from '@/lib/drop-query';
import { sizeText } from '@/lib/files-browse';
import { useChosenFiles } from '@/stores/chosen-files';
import type { Ref } from 'react';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import { hitRows, rows, toolRows } from '@/components/shell/search-dialog';
import { SearchMore } from '@/components/shell/search-more';
import { CommandEmpty, CommandFooter, CommandGroup, CommandList } from '@/components/ui/command';
import {
    CommandBar,
    DropHint,
    HeroBadge,
    HeroTitle,
    HomeHero,
    SearchFileChip,
    SuggestionChip,
    HeroSuggestions,
} from '@/components/ui/launcher';

const SUGGESTIONS = [
    { icon: Image01Icon, label: 'Compress images', group: 'images', tool: 'image-compressor' },
    { icon: BracesIcon, label: 'Format JSON', group: 'data', tool: 'json-studio' },
    { icon: Pdf01Icon, label: 'Merge PDFs', group: 'pdf', tool: 'merge-pdf' },
    { icon: Invoice01Icon, label: 'Make an invoice', group: 'business', tool: 'invoice-generator' },
    {
        icon: MagicWand01Icon,
        label: 'Remove a background',
        group: 'images',
        tool: 'remove-background',
    },
];

export function HomeHeroSection({
    phone,
    first,
    query,
    onQuery,
    inputRef,
    onFile,
    held,
    onClear,
}: {
    phone: boolean;
    first: boolean;
    query: string;
    onQuery: (query: string) => void;
    inputRef: Ref<HTMLInputElement>;
    onFile: (file: File) => void;
    held: File | null;
    onClear: () => void;
}) {
    const voice = useDictation(onQuery);
    const voiceTyping = useVoiceTyping();
    const navigate = useNavigate();
    const kind = held ? dropQuery(held.name, held.type) : '';
    const typed = query.trim().toLowerCase();
    const open = (toolId: string) => {
        if (held) useChosenFiles.getState().hand(toolId, [held]);
        onQuery('');
        if (held) onClear();
        void navigate({ to: '/tools/$toolId', params: { toolId } });
    };
    const image = Boolean(held?.type.startsWith('image/')) && kind !== 'image';
    const keywordHits = held || !typed ? [] : matchTools(query, 40);
    const found = held
        ? [...toolRows(kind, open), ...(image ? toolRows('image', open) : [])].filter(
              (row, index, all) =>
                  all.findIndex((other) => other.id === row.id) === index &&
                  opensFile(row.title, kind) &&
                  (!typed || row.title.toLowerCase().includes(typed)),
          )
        : hitRows(keywordHits, open);
    const fileIcon =
        kind === 'pdf' ? Pdf01Icon : held?.type.startsWith('image/') ? Image01Icon : File01Icon;
    return (
        <HomeHero>
            <HeroBadge icon={Shield01Icon}>
                {TOOL_TOTAL} tools · everything runs on your device
            </HeroBadge>
            <HeroTitle size={phone ? 'compact' : 'default'}>
                {first ? 'Welcome. What are we making today?' : 'Good evening. What’s next?'}
            </HeroTitle>
            <CommandBar
                icon={Search01Icon}
                value={query}
                onValueChange={onQuery}
                inputRef={inputRef}
                chip={
                    held ? (
                        <SearchFileChip icon={fileIcon} onRemove={onClear}>
                            {held.name} · {sizeText(held.size / 1e6)}
                        </SearchFileChip>
                    ) : undefined
                }
                onClear={onClear}
                microphone={
                    voiceTyping && (
                        <VoiceButton dictation={voice} label="Search by voice" before={query} />
                    )
                }
                placeholder={
                    held
                        ? 'Narrow the tools for this file'
                        : `Search ${TOOL_TOTAL} tools, or describe what you need`
                }
                shortcut={phone ? undefined : '⌘K'}
                results={
                    <>
                        <CommandList>
                            {held ? (
                                <CommandEmpty
                                    title={`No tool opens ${held.name}${typed ? ` for “${query.trim()}”` : ''}`}
                                    hint="Clear the file to search all tools, or try a shorter word."
                                />
                            ) : (
                                <CommandEmpty
                                    title={`Nothing matches “${query.trim()}”`}
                                    hint="Try a tool name like “resize”, or describe the job in the AI workspace."
                                />
                            )}
                            {found.length ? (
                                <CommandGroup
                                    heading={
                                        held ? `Open ${held.name} with` : `Tools · ${found.length}`
                                    }
                                    scroll="tall"
                                >
                                    {rows(found)}
                                </CommandGroup>
                            ) : null}
                            {held || !typed ? null : (
                                <SearchMore
                                    query={query}
                                    found={keywordHits}
                                    onTool={open}
                                    onAskAi={() => {
                                        onQuery('');
                                        void navigate({ to: '/ai' });
                                    }}
                                />
                            )}
                        </CommandList>
                        {phone ? null : (
                            <CommandFooter
                                hints={['↑↓ move', '↵ open', 'Esc clear']}
                                status={voice.note || undefined}
                                statusIcon={voice.note ? Mic01Icon : undefined}
                            />
                        )}
                    </>
                }
            />
            <HeroSuggestions>
                {SUGGESTIONS.slice(0, phone ? 3 : 5).map((item) => (
                    <SuggestionChip
                        key={item.label}
                        icon={item.icon}
                        hue={GROUP_HUES[item.group]}
                        onClick={() =>
                            void navigate({ to: '/tools/$toolId', params: { toolId: item.tool } })
                        }
                    >
                        {item.label}
                    </SuggestionChip>
                ))}
            </HeroSuggestions>
            {phone ? null : (
                <DropHint icon={Upload04Icon} onClick={() => pickFile(([file]) => onFile(file))}>
                    Drop a file anywhere on this page and we’ll suggest a tool that takes it
                </DropHint>
            )}
            <SpeechConsent dictation={voice} />
        </HomeHero>
    );
}
