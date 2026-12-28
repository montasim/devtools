import { CpuIcon, SparklesIcon } from '@hugeicons/core-free-icons';

import { GROUP_HUES } from '@/components/app-pages/home-data';
import { hitRows, rows } from '@/components/shell/search-results';
import { Badge } from '@/components/ui/badge';
import { CommandGroup, CommandItem } from '@/components/ui/command';
import { ModelConsentDialog } from '@/components/ui/model-consent-dialog';
import { useMeaningHits } from '@/hooks/use-meaning-hits';
import { pagesFor } from '@/lib/app-routes';
import type { ToolHit } from '@/lib/catalog';
import { wantsMeaning } from '@/lib/meaning-search';
import { MEANING_NEED } from '@/lib/sentence-model';
import { useChatDraft } from '@/stores/chat-draft';
import { useSearchMeaning } from '@/stores/search-meaning';
import { t } from '@/lib/language';

export function SearchMore({
    query,
    found,
    onTool,
    onAskAi,
}: {
    query: string;
    found: ToolHit[];
    onTool: (toolId: string, groupId: string) => void;
    onAskAi: () => void;
}) {
    const typed = query.trim();
    const byMeaning = hitRows(useMeaningHits(typed, found), onTool);
    const model = useSearchMeaning();
    const sentence = Boolean(typed) && wantsMeaning(typed);
    const matched = found.length + byMeaning.length + pagesFor(typed).length > 0;
    const offer = sentence && (model.status === 'off' || model.status === 'error');
    const tryAgain = () => {
        model.ask();
        model.start();
    };
    const handOff = () => {
        useChatDraft.getState().hand(typed);
        onAskAi();
    };
    return (
        <>
            {byMeaning.length ? (
                <CommandGroup
                    heading={
                        <>
                            {t('By meaning')}
                            <Badge tone="ai" size="xs">
                                {t('AI')}
                            </Badge>
                        </>
                    }
                >
                    {rows(byMeaning)}
                </CommandGroup>
            ) : null}
            {sentence || (typed && !matched) ? (
                <CommandGroup
                    heading={matched ? undefined : t('No tool matches “{{a}}”', { a: typed })}
                >
                    {offer ? (
                        <CommandItem
                            value="search-by-meaning"
                            icon={CpuIcon}
                            hue={GROUP_HUES.ai}
                            title={
                                model.status === 'error'
                                    ? 'Try search by meaning again'
                                    : 'Search by meaning'
                            }
                            detail={t(
                                'Find tools from what you describe · downloads the meaning model, {{a}}',
                                { a: MEANING_NEED.size },
                            )}
                            onSelect={model.status === 'error' ? tryAgain : model.ask}
                        />
                    ) : null}
                    <CommandItem
                        value="ask-ai"
                        icon={SparklesIcon}
                        hue={GROUP_HUES.ai}
                        title={t('Do this in the AI workspace: “{{a}}”', { a: typed })}
                        detail="Opens the chat with your words, ready to add text or files"
                        onSelect={handOff}
                    />
                </CommandGroup>
            ) : null}
            {model.asking ? (
                <ModelConsentDialog
                    needs={[MEANING_NEED]}
                    {...(model.status === 'loading' || model.status === 'error'
                        ? { progress: model.download }
                        : {})}
                    onHide={model.hide}
                    reason="Search by meaning finds tools from what you describe, using a model on your device."
                    onDownload={model.start}
                    onClose={model.hide}
                />
            ) : null}
        </>
    );
}
