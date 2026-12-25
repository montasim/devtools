import { CpuIcon } from '@hugeicons/core-free-icons';
import { useImperativeHandle, useState, type Ref } from 'react';

import { SpeechConsent } from '@/components/ui/speech-consent';
import { VoiceButton } from '@/components/ui/voice-button';
import { useDictation, useVoiceTyping } from '@/hooks/use-dictation';

import { Command, CommandFooter, CommandInput } from '@/components/ui/command';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import {
    SearchResults,
    type SearchExtras,
    type SearchRow,
} from '@/components/shell/search-results';
import { downloadLine } from '@/components/ui/model-consent-dialog';
import { useSearchMeaning } from '@/stores/search-meaning';
import { t } from '@/lib/language';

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

export function SearchDialog({
    open,
    phone,
    onOpenChange,
    onTool,
    onPage,
    voiceTrigger,
    initialQuery = '',
    tools,
    extras,
    meaning = false,
}: SearchDialogProps) {
    const [query, setQuery] = useState(initialQuery);
    const voice = useDictation(setQuery);
    const voiceTyping = useVoiceTyping();
    useImperativeHandle(voiceTrigger, () => () => {
        setQuery('');
        voice.toggle('');
    });
    const close = () => {
        if (voice.listening) voice.toggle('');
        onOpenChange(false);
        setQuery('');
    };
    const openTool = (toolId: string, groupId: string) => {
        onTool(toolId, groupId);
        close();
    };
    const model = useSearchMeaning();
    return (
        <Dialog open={open} onOpenChange={(next) => (next ? onOpenChange(true) : close())}>
            <DialogContent
                placement={phone ? 'bottom' : 'center'}
                width="wide"
                showCloseButton={false}
                aria-describedby={undefined}
            >
                <DialogTitle hidden>{t('Search')}</DialogTitle>
                <Command shouldFilter={false} loop>
                    <CommandInput
                        value={query}
                        onValueChange={setQuery}
                        placeholder={
                            phone
                                ? t('Search tools and saved items')
                                : t('Search tools and saved items, or describe what to do…')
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
                    <SearchResults
                        query={query}
                        tools={tools}
                        extras={extras}
                        onTool={openTool}
                        onPage={(label) => {
                            onPage?.(label);
                            close();
                        }}
                    />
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
