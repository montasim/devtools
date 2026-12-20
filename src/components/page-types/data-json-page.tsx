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
import { DataJsonFound } from '@/components/page-types/data-json-found';
import { DataJsonFoundStatus } from '@/components/page-types/data-json-found-status';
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
    Placeholder,
    StatusNote,
    Token,
} from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorSection, KeyValue } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { FILE_LIMITS } from '@/lib/file-limits';
import { jsonPath, type Json } from '@/lib/json-query';
import { countOf } from '@/lib/text-tools';
import { linesMatching, rowsMatching } from '@/lib/text-find';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: BracesIcon,
        title: 'Paste or drop JSON',
        detail: 'It opens as a tree you can fold, search and query.',
        action: 'Choose file',
        limit: FILE_LIMITS.json,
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

const ORDERS = [
    { id: 'A1', customer: 'Rahim', total: 120 },
    { id: 'A2', customer: 'Lena', total: 85.5 },
    { id: 'A3', customer: 'Kofi', total: 240 },
];

const DOC: Json = { status: 'ok', data: { count: 3, orders: ORDERS } };

const RAW = JSON.stringify(DOC, null, 2).split('\n');

const queryText = (path: string) => {
    const run = jsonPath(DOC, path);
    return run.error ?? `[${run.matches.map((match) => match.value).join(', ')}]`;
};

console.assert(queryText('$.data.orders[*].total') === '[120, 85.5, 240]', 'json page query');
console.assert(queryText('$.data.count') === '[3]', 'json page single match');

const FOLDED = [TREE[0], TREE[1], '  ▸ data: { count, orders }', '}'];

export function DataJsonPage({ title = 'JSON viewer', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [folded, setFolded] = useState(false);
    const [view, setView] = useState('tree');
    const [query, setQuery] = useState('$.data.orders[*].total');
    const tool = identity ? DATA_JSON_TOOLS[identity.id] : undefined;
    const [find, setFind] = useState('');
    const finding = Boolean(find.trim());
    const lines = view === 'raw' ? RAW : folded ? FOLDED : TREE;
    const hits = linesMatching(lines, find);
    const rows = rowsMatching(
        ORDERS.map((order) => [order.id, order.customer, String(order.total)]),
        find,
    );
    const found = view === 'table' ? rows.length : hits.filter(Boolean).length;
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
                        value={find}
                        onChange={(event) => setFind(event.target.value)}
                    />
                    <ToggleGroup
                        type="single"
                        value={view}
                        onValueChange={(next) => next && setView(next)}
                        aria-label="View"
                    >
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
                    finding ? (
                        <DataJsonFound tool={tool} find={find} />
                    ) : (
                        <DataJsonCode tool={tool} />
                    )
                ) : view === 'table' ? (
                    rows.length ? (
                        <DataTable
                            columns={['id', 'customer', 'total']}
                            rows={rows}
                            selectedColumn="total"
                            selectedRow={finding ? undefined : 2}
                        />
                    ) : (
                        <Placeholder tone="centered">
                            Nothing matches “{find.trim()}”. Try an id, a name or a number.
                        </Placeholder>
                    )
                ) : (
                    <CodeSurface>
                        <CodeBlock
                            lines={lines}
                            tones={hits.map((hit) => (hit ? 'added' : undefined))}
                        />
                    </CodeSurface>
                )
            }
            status={
                tool ? (
                    finding ? (
                        <>
                            <DataJsonStatus tool={tool} />
                            <DataJsonFoundStatus tool={tool} find={find} />
                        </>
                    ) : (
                        <DataJsonStatus tool={tool} />
                    )
                ) : (
                    <>
                        <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                            Valid JSON
                        </StatusNote>
                        {finding ? (
                            <StatusNote tone={found ? undefined : 'warning'}>
                                {found
                                    ? `“${find.trim()}” on ${countOf(found, view === 'table' ? 'row' : 'line')}`
                                    : `Nothing matches “${find.trim()}”`}
                            </StatusNote>
                        ) : (
                            <StatusNote>3 levels · 21 values</StatusNote>
                        )}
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
                            <Input
                                value={query}
                                onChange={(event) => setQuery(event.target.value)}
                                aria-label="Query"
                            />
                            <CodeText>{queryText(query)}</CodeText>
                        </InspectorSection>
                    </>
                )
            }
        />
    );
}
