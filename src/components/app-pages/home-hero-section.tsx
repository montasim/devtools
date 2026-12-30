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
import { findTool, matchTools, TOOL_TOTAL, type ToolHit } from '@/lib/catalog';
import { PAGE_PATHS } from '@/lib/app-routes';
import { dropQuery, opensFile, pastedTools, sheetTools } from '@/lib/drop-query';
import { sizeText } from '@/lib/files-browse';
import { handFiles } from '@/lib/hand-file';
import { clipboardFile } from '@/lib/pasted-file';
import { useState, type Ref } from 'react';

import { hitRows, rows, toolRows } from '@/components/shell/search-results';
import { SearchPages } from '@/components/shell/search-pages';
import { HomeNews } from '@/components/app-pages/home-news';
import { SearchBest } from '@/components/shell/search-best';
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
import { HeroStream } from '@/components/ui/hero-stream';
import { DropCard, HeroLead } from '@/components/ui/home-sections';
import { foundIn, t } from '@/lib/language';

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
        if (held) await handFiles(toolId, [held]);
        onQuery('');
        if (held) onClear();
        void navigate({ to: '/tools/$toolId', params: { toolId } });
    };
    const image = Boolean(held?.type.startsWith('image/')) && kind !== 'image';
    const keywordHits = held || !typed ? [] : matchTools(query, TOOL_TOTAL);
    const suited = held
        ? pastedTools(/\.tsv$/i.test(held.name) ? 'pasted.tsv' : held.name)
        : undefined;
    const hitsOf = (ids: string[]) =>
        ids.map(findTool).filter((hit): hit is ToolHit => Boolean(hit));
    const suitedHits = hitsOf(suited ?? []);
    const sheetRows = hitRows(hitsOf(sheetTools(kind)), open);
    const opening = (format: string) =>
        toolRows(format, open).filter((row) => opensFile(row.title, format));
    const found = held
        ? [
              ...hitRows(suitedHits, open),
              ...(kind === 'excel' ? sheetRows : []),
              ...(suitedHits.length ? [] : opening(kind)),
              ...sheetRows,
              ...(image ? toolRows('image', open).filter((row) => opensFile(row.title, kind)) : []),
              ...(suited ? opening('text') : []),
          ].filter(
              (row, index, all) =>
                  all.findIndex((other) => other.id === row.id) === index &&
                  foundIn(typed, [row.title]),
          )
        : hitRows(keywordHits, open);
    const fileIcon =
        kind === 'pdf' ? Pdf01Icon : held?.type.startsWith('image/') ? Image01Icon : File01Icon;
    return (
        <HomeHero>
            <HeroStream quiet={Boolean(held ?? typed)} />
            <HomeNews>
                <HeroBadge icon={Shield01Icon}>
                    {TOOL_TOTAL} {t('free tools · no account needed')}
                </HeroBadge>
            </HomeNews>
            <HeroTitle size={phone ? 'compact' : 'default'}>
                {t('Small jobs, done in your browser')}
            </HeroTitle>
            <HeroLead>
                {t(
                    'Edit photos, sign PDFs, clean up data, format code and more. Files you open stay on your device.',
                )}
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
                        ? t('Narrow the tools for this file')
                        : phone
                          ? t('Search {{a}} tools', { a: TOOL_TOTAL })
                          : t('Search {{a}} tools, or describe what you need', { a: TOOL_TOTAL })
                }
                shortcut={phone ? undefined : '⌘K'}
                results={
                    <>
                        <CommandList>
                            {held ? (
                                <CommandEmpty
                                    title={t('No tool opens {{a}}{{b}}', {
                                        a: held.name,
                                        b: typed ? ` for “${query.trim()}”` : '',
                                    })}
                                    hint="Clear the file to search all tools, or try a shorter word."
                                />
                            ) : (
                                <CommandEmpty
                                    title={t('Nothing matches “{{a}}”', { a: query.trim() })}
                                    hint="Try a tool name like “resize”, or describe the job in the AI workspace."
                                />
                            )}
                            {held || !typed ? null : <SearchBest query={query} onTool={open} />}
                            {held ? null : (
                                <SearchPages
                                    query={query}
                                    onPage={(label) => {
                                        onQuery('');
                                        void navigate({ href: PAGE_PATHS[label] });
                                    }}
                                />
                            )}
                            {found.length ? (
                                <CommandGroup
                                    heading={
                                        held
                                            ? t('Open {{a}} with', { a: held.name })
                                            : t('Tools · {{a}}', { a: found.length })
                                    }
                                >
                                    {rows(found)}
                                </CommandGroup>
                            ) : null}
                            {held || !typed ? null : (
                                <SearchMore
                                    query={query}
                                    found={keywordHits}
                                    onTool={open}
                                    onPage={(label) => {
                                        onQuery('');
                                        void navigate({ href: PAGE_PATHS[label] });
                                    }}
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
                error={worded(pasteError)}
            >
                <Button variant="primary" onClick={() => pickFile(([file]) => take(file))}>
                    {t('Choose file')}
                </Button>
                <Button onClick={() => void paste()}>
                    <HugeiconsIcon icon={ClipboardIcon} />
                    {t('Paste')}
                </Button>
            </DropCard>
            <SpeechConsent dictation={voice} />
        </HomeHero>
    );
}
