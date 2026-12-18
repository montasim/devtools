import { useState } from 'react';

import { DataQueryDetails } from '@/components/page-types/data-query-details';
import { DataQueryOutput } from '@/components/page-types/data-query-output';
import { DataQueryStatus } from '@/components/page-types/data-query-status';
import { DATA_QUERY_TOOLS, QUERY_INPUT } from '@/components/page-types/data-query-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import {
    CodeBlock,
    CodeSurface,
    CopyButton,
    Pane,
    PaneRow,
    PhoneTabs,
    Placeholder,
} from '@/components/ui/code';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const HISTORY: HistorySeed[] = [
    { label: 'Paste orders.json', kind: 'open', minutesAgo: 30 },
    { label: 'Query the totals', kind: 'edit', minutesAgo: 12 },
];

export function DataQueryPage({ title = 'JSONPath tester', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [view, setView] = useState('values');
    const [phoneTab, setPhoneTab] = useState('output');
    const tool =
        DATA_QUERY_TOOLS[identity?.id ?? 'jsonpath-tester'] ?? DATA_QUERY_TOOLS['jsonpath-tester'];
    if (!tool) return null;
    const states: ToolStates = {
        empty: (
            <PaneRow>
                <Placeholder>Paste JSON to query</Placeholder>
                <ResultEmpty title="The query result will appear here" hint="Paste JSON to query" />
            </PaneRow>
        ),
        work: {
            title: 'Running the query',
            steps: [
                { label: 'Parse the JSON', seconds: 1, total: 48, unit: 'KB' },
                { label: 'Run the query', seconds: 0.5 },
            ],
        },
        error: { ...tool.error, action: 'Show the spot' },
        warning: {
            title: 'No matches',
            detail: 'The query is valid but selects nothing in this document.',
        },
    };
    return (
        <ToolWorkspace
            history={HISTORY}
            state={state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: tool.downloads.map((label) => ({ label })),
            }}
            sheetTitle="Result"
            main={(size) => {
                const output = <DataQueryOutput view={view} />;
                const input = (
                    <CodeSurface>
                        <CodeBlock lines={QUERY_INPUT} />
                    </CodeSurface>
                );
                const show = (
                    <ToggleGroup
                        type="single"
                        value={view}
                        onValueChange={(next) => next && setView(next)}
                        aria-label="Show"
                    >
                        <ToggleGroupItem value="values">Values</ToggleGroupItem>
                        <ToggleGroupItem value="paths">Paths</ToggleGroupItem>
                    </ToggleGroup>
                );
                return size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                value={phoneTab}
                                onValueChange={(next) => next && setPhoneTab(next)}
                                aria-label="Pane"
                            >
                                <ToggleGroupItem value="json">JSON</ToggleGroupItem>
                                <ToggleGroupItem value="output">Output</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {phoneTab === 'json' ? input : output}
                    </Pane>
                ) : (
                    <PaneRow>
                        <Pane title="JSON" titleSize="xs">
                            {input}
                        </Pane>
                        <Pane
                            title="Output"
                            titleSize="xs"
                            actions={
                                <>
                                    {show}
                                    <CopyButton />
                                </>
                            }
                        >
                            {output}
                        </Pane>
                    </PaneRow>
                );
            }}
            status={<DataQueryStatus />}
            inspectorLabel="Matches"
            keepInspector
            inspector={<DataQueryDetails />}
        />
    );
}
