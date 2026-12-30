import { SparklesIcon } from '@hugeicons/core-free-icons';

import { hitRows, rows } from '@/components/shell/search-results';
import { Badge } from '@/components/ui/badge';
import { CommandGroup, CommandItem, CommandLead } from '@/components/ui/command';
import { useLeadHits } from '@/hooks/use-lead-hits';
import { useOnlineHits } from '@/hooks/use-online-hits';
import { t } from '@/lib/language';

const PLACES = ['first', 'second', 'third'];

export function SearchBest({
    query,
    onTool,
}: {
    query: string;
    onTool: (toolId: string, groupId: string) => void;
}) {
    const online = useOnlineHits(query);
    const led = useLeadHits(query);
    const waiting = online.waiting;
    const hits = led.length ? led : online.hits;
    if (!waiting && !hits.length) return null;
    return (
        <CommandGroup
            heading={
                <>
                    {t('Best matches')}
                    <Badge tone="ai" size="xs">
                        {t('AI')}
                    </Badge>
                </>
            }
        >
            <CommandLead
                waiting={waiting}
                first={led.map((hit) => hit.tool.id).join() || undefined}
            />
            {waiting
                ? PLACES.map((place) => (
                      <CommandItem
                          key={place}
                          value={`best ${place}`}
                          disabled
                          icon={SparklesIcon}
                          title="Reading your request…"
                          note="Online AI is finding the right tool"
                      />
                  ))
                : rows(hitRows(hits, onTool).map((row) => ({ ...row, id: `best ${row.id}` })))}
        </CommandGroup>
    );
}
