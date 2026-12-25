import { Mic01Icon } from '@hugeicons/core-free-icons';
import { useState, type ComponentProps } from 'react';

import { SearchResults } from '@/components/shell/search-results';
import { CommandFooter } from '@/components/ui/command';
import { SearchBox } from '@/components/ui/search-box';
import { SpeechConsent } from '@/components/ui/speech-consent';
import { VoiceButton } from '@/components/ui/voice-button';
import { useDictation, useVoiceTyping } from '@/hooks/use-dictation';
import { useEarlyTyping } from '@/hooks/use-early-typing';
import { useShortcutBindings } from '@/hooks/use-shortcut-bindings';
import { said } from '@/lib/language';

export function SearchField({
    onTool,
    onPage,
    ...box
}: Pick<ComponentProps<typeof SearchBox>, 'placement' | 'label' | 'placeholder'> & {
    onTool: (toolId: string, groupId: string) => void;
    onPage: (label: string) => void;
}) {
    const [query, setQuery] = useState('');
    useEarlyTyping(setQuery, `input[data-slot=search-box][data-placement=${box.placement}]`);
    const keys = useShortcutBindings()['Search everything']?.[0]?.join('') ?? '⌘K';
    const voice = useDictation(setQuery);
    const voiceTyping = useVoiceTyping();
    const done = () => {
        if (voice.listening) voice.toggle('');
        setQuery('');
    };
    return (
        <>
            <SearchBox
                {...said(box)}
                shortcut={keys}
                value={query}
                onValueChange={setQuery}
                voice={
                    voiceTyping ? (
                        <VoiceButton
                            dictation={voice}
                            label="Search by voice"
                            before={query}
                            compact={box.placement !== 'page'}
                        />
                    ) : null
                }
                results={
                    <>
                        <SearchResults
                            query={query}
                            onTool={(toolId, groupId) => {
                                done();
                                onTool(toolId, groupId);
                            }}
                            onPage={(label) => {
                                done();
                                onPage(label);
                            }}
                        />
                        <CommandFooter
                            hints={['↑↓ move', '↵ open', 'Esc clear']}
                            status={voice.note || undefined}
                            statusIcon={voice.note ? Mic01Icon : undefined}
                        />
                    </>
                }
            />
            <SpeechConsent dictation={voice} />
        </>
    );
}
