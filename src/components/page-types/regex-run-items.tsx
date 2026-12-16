import { MatchItem, MatchList } from '@/components/ui/code';
import { Text } from '@/components/ui/typography';
import { InspectorSection } from '@/components/ui/workspace';
import { useRegexRun } from '@/hooks/use-regex-run';

export function RegexRunItems({ split }: { split: boolean }) {
    const run = useRegexRun();
    return (
        <InspectorSection title={`${split ? 'Pieces' : 'Matches'} · ${run.items.length}`}>
            {run.items.length ? (
                <MatchList>
                    {run.items.map((item, i) => (
                        <MatchItem key={i} value={item.value} detail={item.detail} />
                    ))}
                </MatchList>
            ) : (
                <Text tone="muted" size="inherit">
                    {run.error ?? 'Nothing matches yet'}
                </Text>
            )}
        </InspectorSection>
    );
}
