import { Book02Icon, Exchange01Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { DataQueryPage } from '@/components/page-types/data-query-page';
import { DATA_QUERY_TOOLS } from '@/components/page-types/data-query-tools';
import { RegexRunItems } from '@/components/page-types/regex-run-items';
import { RegexRunStatus } from '@/components/page-types/regex-run-status';
import { RegexRunText } from '@/components/page-types/regex-run-text';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import {
    CodeBlock,
    CodeSurface,
    CodeText,
    LineList,
    Match,
    MatchItem,
    MatchList,
    Pane,
    PatternField,
    PhoneTabs,
    Placeholder,
    StatusNote,
    Token,
} from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorField, InspectorSection } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    empty: (
        <Placeholder>
            Type a pattern above, then paste the text to test it against. Matches highlight as you
            type.
        </Placeholder>
    ),
    work: {
        title: 'Testing',
        steps: [
            { label: 'Compile the pattern', seconds: 0.3 },
            { label: 'Match each line', seconds: 3, total: 1240, unit: 'lines' },
        ],
    },
    error: {
        title: 'Pattern can’t run',
        detail: 'Unclosed group: “(” at position 1 has no “)”.',
        action: 'Show the spot',
    },
    warning: {
        title: 'Slow pattern',
        detail: 'Nested quantifiers like (a+)+ can take seconds on long text. Testing stops after 2 s.',
    },
};

const TEXT = [
    <>
        Call <Match>555-0172</Match> or <Match>555-0199</Match> before Friday.
    </>,
    'Fax 555 0100 is no longer used.',
    <>
        Office: <Match>555-0143</Match>
    </>,
];

const MATCHES = [
    { value: '555-0172', line: 1 },
    { value: '555-0199', line: 1 },
    { value: '555-0143', line: 3 },
];

const VARIANTS = new Set(['developer-split', 'developer-extract']);

const VARIANT_STATES: ToolStates = {
    work: { title: 'Matching', steps: [{ label: 'Run the pattern', seconds: 0.3 }] },
    error: {
        title: 'Pattern can’t run',
        detail: 'The pattern has a syntax error. Check brackets and escapes.',
    },
    warning: {
        title: 'Slow pattern',
        detail: 'Nested quantifiers like (a+)+ can take seconds on long text.',
    },
};

const REFERENCE = [
    '\\d digit · \\w word character · \\s space',
    '. any character · ^ start · $ end',
    '* 0 or more · + 1 or more · ? optional',
    '{n,m} between n and m · (…) group · | or',
];

const HISTORY: HistorySeed[] = [
    { label: 'Paste 1,240 lines', kind: 'open', minutesAgo: 44 },
    { label: 'Pattern ^\\w+@', kind: 'edit', minutesAgo: 40 },
    { label: 'Flags g, m', kind: 'setting', minutesAgo: 38 },
    { label: 'Group the domain', kind: 'edit', minutesAgo: 7 },
];

export function DevPlaygroundPage({ title = 'Regex tester', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [replacing, setReplacing] = useState(false);
    const [reference, setReference] = useState(false);
    const query = identity ? DATA_QUERY_TOOLS[identity.id] : undefined;
    if (query) return <DataQueryPage title={title} tasks={tasks} state={state} />;
    if (identity && VARIANTS.has(identity.id)) {
        const split = identity.id === 'developer-split';
        return (
            <ToolWorkspace
                history={[{ label: 'Edit the pattern', kind: 'edit', minutesAgo: 3 }]}
                state={state}
                states={VARIANT_STATES}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                canUndo
                mainAction={{
                    label: 'Download',
                    menuLabel: 'Download options',
                    items: (split
                        ? ['Pieces as text', 'Pieces as JSON']
                        : ['Matches as CSV', 'Matches as JSON']
                    ).map((label) => ({ label })),
                }}
                main={
                    <Pane>
                        <RegexRunText />
                    </Pane>
                }
                status={<RegexRunStatus />}
                keepInspector
                inspectorLabel={split ? 'Pieces' : 'Matches'}
                inspector={<RegexRunItems split={split} />}
            />
        );
    }
    const items = MATCHES.map((match) => ({
        value: match.value,
        detail: `Line ${match.line} · group 1: ${match.value.slice(0, 3)} · group 2: ${match.value.slice(4)}`,
    }));
    return (
        <ToolWorkspace
            history={HISTORY}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'Matches as CSV' }, { label: 'Matches as JSON' }],
            }}
            sheetTitle="Matches"
            options={
                <>
                    <PatternField label="Pattern">
                        /
                        <Token kind="keyword">
                            (\d{'{3}'})-(\d{'{4}'})
                        </Token>
                        /<Token kind="string">g</Token>
                    </PatternField>
                    <ToggleGroup type="multiple" defaultValue={['g']} aria-label="Flags">
                        {['g', 'i', 'm', 's', 'u'].map((flag) => (
                            <ToggleGroupItem key={flag} value={flag}>
                                {flag}
                            </ToggleGroupItem>
                        ))}
                    </ToggleGroup>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Pattern reference"
                        aria-pressed={reference}
                        onClick={() => setReference(!reference)}
                    >
                        <HugeiconsIcon icon={Book02Icon} />
                    </Button>
                </>
            }
            main={(size) => (
                <Pane>
                    {size === 'phone' ? (
                        <PhoneTabs>
                            <ToggleGroup
                                type="single"
                                width="full"
                                defaultValue="text"
                                aria-label="Show"
                            >
                                <ToggleGroupItem value="text">Text</ToggleGroupItem>
                                <ToggleGroupItem value="matches">{'Matches · 3'}</ToggleGroupItem>
                            </ToggleGroup>
                        </PhoneTabs>
                    ) : null}
                    <CodeSurface pad="md">
                        <CodeBlock lines={TEXT} wrap numbered={false} />
                    </CodeSurface>
                </Pane>
            )}
            status={
                <>
                    <StatusNote>3 matches · 2 groups</StatusNote>
                    <StatusNote>0.2 ms</StatusNote>
                    <BarSpacer />
                    <Button
                        variant="ghost"
                        size="sm"
                        aria-pressed={replacing}
                        onClick={() => setReplacing(!replacing)}
                    >
                        <HugeiconsIcon icon={Exchange01Icon} />
                        Replace…
                    </Button>
                </>
            }
            inspectorLabel="Matches"
            inspector={
                <>
                    <InspectorSection title={'Matches · 3'}>
                        <MatchList>
                            {items.map((item) => (
                                <MatchItem
                                    key={item.value}
                                    value={item.value}
                                    detail={item.detail}
                                />
                            ))}
                        </MatchList>
                    </InspectorSection>
                    {reference ? (
                        <InspectorSection title="Pattern reference">
                            <LineList lines={REFERENCE} />
                        </InspectorSection>
                    ) : null}
                    {replacing ? (
                        <InspectorSection title="Replace">
                            <InspectorField label="Replace with">
                                <Input
                                    width="full"
                                    defaultValue="($1) $2"
                                    aria-label="Replace with"
                                />
                            </InspectorField>
                            <CodeText>(555) 0172 · (555) 0199 · (555) 0143</CodeText>
                        </InspectorSection>
                    ) : null}
                    <InspectorSection title="Explanation">
                        <LineList
                            lines={[
                                '( \\d{3} ) three digits, captured',
                                '- a hyphen',
                                '( \\d{4} ) four digits, captured',
                            ]}
                        />
                    </InspectorSection>
                </>
            }
        />
    );
}
