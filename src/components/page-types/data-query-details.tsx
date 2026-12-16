import { LineList, MatchItem, MatchList } from '@/components/ui/code';
import { InspectorSection } from '@/components/ui/workspace';
import { useQueryRun } from '@/hooks/use-query-run';

export function DataQueryDetails() {
    const run = useQueryRun();
    return (
        <>
            <InspectorSection title={`Matches · ${run.matches.length}`}>
                <MatchList>
                    {run.matches.map((match, index) => (
                        <MatchItem
                            key={`${index}-${match.detail}`}
                            value={match.value}
                            detail={match.detail}
                        />
                    ))}
                </MatchList>
            </InspectorSection>
            <InspectorSection title="Explanation">
                <LineList lines={run.explain} />
            </InspectorSection>
        </>
    );
}
