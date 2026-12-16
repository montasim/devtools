import { CircleIcon } from '@hugeicons/core-free-icons';

import { DataChart, MiniHistogram } from '@/components/ui/data-table';
import { HistoryItem, HistoryList, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useTableView } from '@/hooks/use-table-view';

export function DataTableDetails() {
    const view = useTableView();
    if (!view) return null;
    return (
        <>
            <InspectorSection title={view.section}>
                {view.facts.map(([label, value]) => (
                    <KeyValue key={label} label={label}>
                        {value}
                    </KeyValue>
                ))}
                {view.histogram ? (
                    <MiniHistogram label={view.section} values={view.histogram} />
                ) : null}
                {view.steps ? (
                    <HistoryList label="Steps">
                        {view.steps.map((step, index) => (
                            <HistoryItem
                                key={`${index}-${step}`}
                                icon={CircleIcon}
                                current={index === (view.steps?.length ?? 0) - 1}
                            >
                                {step}
                            </HistoryItem>
                        ))}
                    </HistoryList>
                ) : null}
            </InspectorSection>
            {view.preview ? (
                <InspectorSection title="Chart">
                    <DataChart chart={view.preview} compact />
                </InspectorSection>
            ) : null}
        </>
    );
}
