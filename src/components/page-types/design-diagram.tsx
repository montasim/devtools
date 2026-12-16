import { CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import { DbDiagramCanvas } from '@/components/page-types/db-diagram-canvas';
import { DbDiagramExport } from '@/components/page-types/db-diagram-export';
import { DbDiagramSource } from '@/components/page-types/db-diagram-source';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import {
    CodeBlock,
    CodeSurface,
    Pane,
    PaneRow,
    PhoneTabs,
    Placeholder,
    StatusNote,
    Token,
} from '@/components/ui/code';
import { DiagramArrow, DiagramBranch, DiagramCanvas, DiagramNode } from '@/components/ui/design';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import {
    BarSpacer,
    InspectorField,
    InspectorSection,
    KeyValue,
    StripField,
    ZoomControl,
} from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Pane width="source">
                <Placeholder>Write Mermaid, or paste a database schema</Placeholder>
            </Pane>
            <Placeholder tone="canvas">The diagram will appear here</Placeholder>
        </PaneRow>
    ),
    work: {
        title: 'Rendering',
        steps: [
            { label: 'Read the diagram', seconds: 0.8 },
            { label: 'Lay out the nodes', seconds: 3, total: 120, unit: 'nodes' },
            { label: 'Draw the diagram', seconds: 1 },
        ],
    },
    error: {
        title: 'Line 3 can’t be read',
        detail: 'Expected an arrow after B. Mermaid links look like A --> B.',
        action: 'Show the line',
    },
    warning: {
        title: 'Large diagram',
        detail: '300 nodes. Layout may take a few seconds; turn off live rendering to type smoothly.',
    },
};

function source(direction: string) {
    return [
        <>
            <Token kind="keyword">flowchart</Token> {direction}
        </>,
        '  A[Upload] --> B{Valid?}',
        '  B -- yes --> C[Process]',
        '  B -- no --> D[Show error]',
        '  C --> E[Download]',
    ];
}

function flowchart(vertical: boolean, theme: string) {
    const tone = (wanted: 'decision' | 'error') => (theme === 'neutral' ? 'step' : wanted);
    return (
        <DiagramCanvas vertical={vertical} theme={theme === 'dark' ? 'dark' : undefined}>
            <DiagramNode>Upload</DiagramNode>
            <DiagramArrow vertical={vertical} />
            <DiagramNode tone={tone('decision')}>Valid?</DiagramNode>
            <DiagramArrow vertical={vertical} />
            <DiagramBranch vertical={vertical}>
                <DiagramNode>Process</DiagramNode>
                <DiagramNode tone={tone('error')}>Show error</DiagramNode>
            </DiagramBranch>
            <DiagramArrow vertical={vertical} />
            <DiagramNode>Download</DiagramNode>
        </DiagramCanvas>
    );
}

const HISTORY: HistorySeed[] = [
    { label: 'Open upload-flow.mmd', kind: 'open', minutesAgo: 40 },
    { label: 'Add the error branch', kind: 'edit', minutesAgo: 22 },
    { label: 'Layout left to right', kind: 'setting', minutesAgo: 8 },
    { label: 'Export SVG', kind: 'export', minutesAgo: 1 },
];

export function DesignDiagramPage({ title = 'Mermaid renderer', tasks, state }: PageTypeProps) {
    const db = useToolIdentity()?.id === 'db-diagram-edit';
    const [editing, setEditing] = useState(false);
    const [direction, setDirection] = useState('LR');
    const [theme, setTheme] = useState('default');
    const diagram = db ? <DbDiagramCanvas /> : flowchart(direction === 'TB', theme);
    return (
        <ToolWorkspace
            fitPercent={100}
            history={
                db
                    ? [
                          { label: 'Open schema.dbml', kind: 'open', minutesAgo: 50 },
                          { label: 'Link orders → users', kind: 'edit', minutesAgo: 12 },
                      ]
                    : HISTORY
            }
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (db
                    ? ['SVG', 'SQL', 'DBML', 'Mermaid']
                    : ['SVG', 'PNG', 'Mermaid source']
                ).map((label) => ({ label })),
            }}
            sheetTitle="Selected"
            options={
                <>
                    <StripField label="Direction">
                        <ToggleGroup
                            type="single"
                            value={direction}
                            onValueChange={(next) => {
                                if (next) setDirection(next);
                            }}
                            aria-label="Direction"
                        >
                            <ToggleGroupItem value="LR">Left to right</ToggleGroupItem>
                            <ToggleGroupItem value="TB">Top to bottom</ToggleGroupItem>
                        </ToggleGroup>
                    </StripField>
                    <StripField label="Theme">
                        <Select value={theme} onValueChange={setTheme}>
                            <SelectTrigger aria-label="Theme">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="default">Default</SelectItem>
                                <SelectItem value="neutral">Neutral</SelectItem>
                                <SelectItem value="dark">Dark</SelectItem>
                            </SelectContent>
                        </Select>
                    </StripField>
                </>
            }
            main={(size) =>
                size === 'phone' ? (
                    <Pane>
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                defaultValue="diagram"
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="source">Source</ToggleGroupItem>
                                <ToggleGroupItem value="diagram">Diagram</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                        {diagram}
                    </Pane>
                ) : (
                    <PaneRow>
                        <Pane width={size === 'tablet' ? 'narrow' : 'source'}>
                            {db ? (
                                <DbDiagramSource />
                            ) : (
                                <CodeSurface>
                                    <CodeBlock lines={source(direction)} />
                                </CodeSurface>
                            )}
                        </Pane>
                        {diagram}
                    </PaneRow>
                )
            }
            status={
                <>
                    <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                        Rendered
                    </StatusNote>
                    <StatusNote>{db ? '3 tables · 2 references' : '5 nodes · 4 links'}</StatusNote>
                    <BarSpacer />
                    <ZoomControl />
                </>
            }
            inspectorLabel="Selected"
            keepInspector={db}
            inspector={
                <>
                    <InspectorSection title={db ? 'Selected: orders' : 'Selected: Valid?'}>
                        <KeyValue label={db ? 'Columns' : 'Shape'}>
                            {db ? '3' : 'Decision'}
                        </KeyValue>
                        <KeyValue label={db ? 'References' : 'Links'}>
                            {db ? 'users.id' : '2 out'}
                        </KeyValue>
                        {editing ? (
                            <InspectorField label="Label">
                                <Input
                                    width="full"
                                    defaultValue={db ? 'orders' : 'Valid?'}
                                    aria-label="Label"
                                />
                            </InspectorField>
                        ) : null}
                        <Button
                            size="sm"
                            aria-pressed={editing}
                            onClick={() => setEditing(!editing)}
                        >
                            {editing ? 'Done' : 'Edit label'}
                        </Button>
                    </InspectorSection>
                    {db ? <DbDiagramExport /> : null}
                </>
            }
        />
    );
}
