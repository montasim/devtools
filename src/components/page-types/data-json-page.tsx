import {
    ArrowExpandIcon,
    ArrowShrinkIcon,
    BracesIcon,
    CheckmarkCircle02Icon,
    Search01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { DataJsonCode } from '@/components/page-types/data-json-code';
import { DataJsonFacts } from '@/components/page-types/data-json-facts';
import { DataJsonStatus } from '@/components/page-types/data-json-status';
import { DATA_JSON_TOOLS } from '@/components/page-types/data-json-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import {
    CodeBlock,
    CodeSurface,
    CodeText,
    CopyButton,
    Match,
    StatusNote,
    Token,
} from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: BracesIcon,
        title: 'Paste or drop JSON',
        detail: 'Up to 50 MB. It opens as a tree you can fold, search and query.',
        action: 'Choose file',
    },
    work: {
        title: 'Parsing',
        steps: [
            { label: 'Read the file', seconds: 6, total: 48, unit: 'MB' },
            { label: 'Parse the JSON', seconds: 3 },
            { label: 'Format the result', seconds: 1 },
        ],
    },
    error: {
        title: 'Invalid JSON',
        detail: 'Line 14, column 9: expected “,” after a value. A trailing comma is the usual cause.',
        action: 'Show the spot',
    },
    warning: {
        title: 'Duplicate keys',
        detail: '“id” appears twice in object 2; the last one wins.',
    },
};

const TREE = [
    <>
        {'▾ {  '}
        <Token kind="muted">3 keys</Token>
    </>,
    <>
        {'    status: '}
        <Token kind="string">"ok"</Token>
    </>,
    '  ▾ data: {',
    <>
        {'      count: '}
        <Token kind="number">3</Token>
    </>,
    <>
        {'    ▾ orders: [  '}
        <Token kind="muted">3 items</Token>
    </>,
    '      ▸ 0: { id, customer, total }',
    '      ▸ 1: { id, customer, total }',
    '      ▾ 2: {',
    <>
        {'          id: '}
        <Token kind="string">"A3"</Token>
    </>,
    <>
        {'          customer: '}
        <Token kind="string">"Kofi"</Token>
    </>,
    <>
        {'          '}
        <Match selection="padded">
            total: <Token kind="number">240</Token>
        </Match>
    </>,
    '        }',
    '    ]',
    '  }',
    '}',
];

const HISTORY: HistorySeed[] = [
    { label: 'Paste the response', kind: 'open', minutesAgo: 1450 },
    { label: 'Format, 2 spaces', kind: 'setting', minutesAgo: 1449 },
    { label: 'Sort keys', kind: 'setting', minutesAgo: 9 },
    { label: 'Fix trailing comma', kind: 'edit', minutesAgo: 3 },
];

const FOLDED = [TREE[0], TREE[1], '  ▸ data: { count, orders }', '}'];

export function DataJsonPage({ title = 'JSON viewer', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [folded, setFolded] = useState(false);
    const tool = identity ? DATA_JSON_TOOLS[identity.id] : undefined;
    const lines = folded ? FOLDED : TREE;
    const history: HistorySeed[] = tool
        ? [
              { label: `Open ${tool.file}`, kind: 'open', minutesAgo: 9 },
              { label: title, kind: 'run', minutesAgo: 8 },
          ]
        : HISTORY;
    return (
        <ToolWorkspace
            history={history}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: tool?.file ?? 'response.json',
                detail: tool?.size ?? '48 KB',
                icon: BracesIcon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (tool?.downloads ?? ['JSON, formatted', 'JSON, minified']).map((label) => ({
                    label,
                })),
            }}
            sheetTitle="Selected and query"
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="wide"
                        placeholder="Find key or value"
                        aria-label="Find key or value"
                    />
                    <ToggleGroup type="single" defaultValue="tree" aria-label="View">
                        <ToggleGroupItem value="tree">Tree</ToggleGroupItem>
                        <ToggleGroupItem value="raw">Raw</ToggleGroupItem>
                        <ToggleGroupItem value="table">Table</ToggleGroupItem>
                    </ToggleGroup>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Fold all"
                        aria-pressed={folded}
                        onClick={() => setFolded(true)}
                    >
                        <HugeiconsIcon icon={ArrowShrinkIcon} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Unfold all"
                        aria-pressed={!folded}
                        onClick={() => setFolded(false)}
                    >
                        <HugeiconsIcon icon={ArrowExpandIcon} />
                    </Button>
                    <BarSpacer />
                    <CodeText>$.data.orders[2].total</CodeText>
                </>
            }
            main={
                tool ? (
                    <DataJsonCode tool={tool} />
                ) : (
                    <CodeSurface>
                        <CodeBlock lines={lines} />
                    </CodeSurface>
                )
            }
            status={
                tool ? (
                    <DataJsonStatus tool={tool} />
                ) : (
                    <>
                        <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                            Valid JSON
                        </StatusNote>
                        <StatusNote>3 levels · 21 values</StatusNote>
                        <BarSpacer />
                        <StatusNote>48 KB</StatusNote>
                    </>
                )
            }
            inspectorLabel="Selected and query"
            keepInspector={Boolean(tool)}
            inspector={
                tool ? (
                    <DataJsonFacts tool={tool} />
                ) : (
                    <>
                        <InspectorSection title="Selected">
                            <KeyValue label="Path">$.data.orders[2].total</KeyValue>
                            <KeyValue label="Type">number</KeyValue>
                            <CopyButton label="Copy path" text="$.data.orders[2].total" />
                        </InspectorSection>
                        <InspectorSection title="Query">
                            <Input defaultValue="$.data.orders[*].total" aria-label="Query" />
                            <CodeText>[120, 85.5, 240]</CodeText>
                        </InspectorSection>
                    </>
                )
            }
        />
    );
}
