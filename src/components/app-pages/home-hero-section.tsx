import { SpeechConsent } from '@/components/ui/speech-consent';
import { VoiceButton } from '@/components/ui/voice-button';
import { useTouchText } from '@/hooks/use-phone';
import { useDictation, useVoiceTyping } from '@/hooks/use-dictation';
import {
    ClipboardIcon,
    File01Icon,
    Image01Icon,
    Mic01Icon,
    Pdf01Icon,
    Search01Icon,
    Shield01Icon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useNavigate } from '@tanstack/react-router';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { matchTools, TOOL_TOTAL } from '@/lib/catalog';
import { PAGE_PATHS } from '@/lib/app-routes';
import { dropQuery, opensFile } from '@/lib/drop-query';
import { sizeText } from '@/lib/files-browse';
import { handFile } from '@/lib/hand-file';
import { clipboardFile } from '@/lib/pasted-file';
import { useState, type Ref } from 'react';

import { hitRows, rows, toolRows } from '@/components/shell/search-results';
import { SearchPages } from '@/components/shell/search-pages';
import { SearchMore } from '@/components/shell/search-more';
import { CommandEmpty, CommandFooter, CommandGroup, CommandList } from '@/components/ui/command';
import {
    CommandBar,
    HeroBadge,
    HeroTitle,
    HomeHero,
    SearchFileChip,
} from '@/components/ui/launcher';
import { Button } from '@/components/ui/button';
import { DropCard, HeroLead } from '@/components/ui/home-sections';

const KINDS = ['Images', 'PDF', 'CSV', 'JSON', 'Text', 'Audio', 'Video', 'ZIP', 'SVG', 'Fonts'];

export function HomeHeroSection({
    phone,
    query,
    onQuery,
    inputRef,
    onFile,
    held,
    onClear,
}: {
    phone: boolean;
    query: string;
    onQuery: (query: string) => void;
    inputRef: Ref<HTMLInputElement>;
    onFile: (file: File) => void;
    held: File | null;
    onClear: () => void;
}) {
    const voice = useDictation(onQuery);
    const voiceTyping = useVoiceTyping();
    const worded = useTouchText();
    const navigate = useNavigate();
    const [pasteError, setPasteError] = useState('');
    const take = (file: File) => {
        setPasteError('');
        onFile(file);
    };
    const paste = () =>
        clipboardFile().then(
            (file) =>
                file ? take(file) : setPasteError('The clipboard has no text or image to paste.'),
            () =>
                setPasteError(
                    'The browser didn’t allow reading the clipboard. Press Ctrl+V on this page.',
                ),
        );
    const kind = held ? dropQuery(held.name, held.type) : '';
    const typed = query.trim().toLowerCase();
    const open = async (toolId: string) => {
        if (held) await handFile(toolId, held);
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
            <HeroBadge icon={Shield01Icon}>{TOOL_TOTAL} free tools · no account needed</HeroBadge>
            <HeroTitle size={phone ? 'compact' : 'default'}>
                Small jobs, done in your browser
            </HeroTitle>
            <HeroLead>
                Edit photos, sign PDFs, clean up data, format code and more. Files you open stay on
                your device.
            </HeroLead>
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
                        : phone
                          ? `Search ${TOOL_TOTAL} tools`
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
                            {held ? null : (
                                <SearchPages
                                    query={query}
                                    onPage={(label) => {
                                        onQuery('');
                                        void navigate({ to: PAGE_PATHS[label] });
                                    }}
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
            <DropCard
                icon={Upload04Icon}
                title={worded('Drop a file, or paste anything')}
                detail="We’ll suggest the tools that open it."
                kinds={KINDS}
                error={worded(pasteError)}
            >
                <Button variant="primary" onClick={() => pickFile(([file]) => take(file))}>
                    Choose file
                </Button>
                <Button onClick={() => void paste()}>
                    <HugeiconsIcon icon={ClipboardIcon} />
                    Paste
                </Button>
            </DropCard>
            <SpeechConsent dictation={voice} />
        </HomeHero>
    );
}
