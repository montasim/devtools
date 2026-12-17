import { useVoiceInput } from '@/hooks/use-voice-input';
import { Button } from '@/components/ui/button';
import { HugeiconsIcon } from '@hugeicons/react';
import {
    BracesIcon,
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
import { TOOL_TOTAL } from '@/lib/catalog';
import type { Ref } from 'react';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import { rows, toolRows } from '@/components/shell/search-dialog';
import { CommandEmpty, CommandFooter, CommandGroup, CommandList } from '@/components/ui/command';
import {
    CommandBar,
    DropHint,
    HeroBadge,
    HeroTitle,
    HomeHero,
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
        group: 'ai',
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
}: {
    phone: boolean;
    first: boolean;
    query: string;
    onQuery: (query: string) => void;
    inputRef: Ref<HTMLInputElement>;
    onFile: (file: File) => void;
}) {
    const voice = useVoiceInput(onQuery);
    const navigate = useNavigate();
    const found = toolRows(query, (toolId) => {
        onQuery('');
        void navigate({ to: '/tools/$toolId', params: { toolId } });
    });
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
                microphone={
                    voice.supported && (
                        <Button
                            variant="ghost"
                            size="icon"
                            aria-label={voice.listening ? 'Stop listening' : 'Search by voice'}
                            aria-pressed={voice.listening}
                            title={voice.listening ? 'Stop listening' : 'Search by voice'}
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={voice.toggle}
                        >
                            <HugeiconsIcon icon={Mic01Icon} />
                        </Button>
                    )
                }
                placeholder={`Search ${TOOL_TOTAL} tools, or describe what you need`}
                shortcut={phone ? undefined : '⌘K'}
                results={
                    <>
                        <CommandList>
                            <CommandEmpty
                                title={`Nothing matches “${query.trim()}”`}
                                hint="Try a tool name like “resize”, or describe the job in the AI workspace."
                            />
                            {found.length ? (
                                <CommandGroup heading={`Tools · ${found.length}`} scroll="tall">
                                    {rows(found)}
                                </CommandGroup>
                            ) : null}
                        </CommandList>
                        {phone ? null : (
                            <CommandFooter hints={['↑↓ move', '↵ open', 'Esc clear']} />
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
                    Drop a file anywhere on this page and we’ll suggest a tool
                </DropHint>
            )}
        </HomeHero>
    );
}
