import { ArrowDown01Icon, ArrowUp02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useState } from 'react';

import { JsonDiffMain } from '@/components/page-types/json-diff-main';
import { JsonDiffStatus } from '@/components/page-types/json-diff-status';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfComparePage } from '@/components/page-types/pdf-compare';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    CodeBlock,
    CodeSurface,
    Pane,
    PaneRow,
    Placeholder,
    StatusNote,
} from '@/components/ui/code';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Placeholder>Paste the original text</Placeholder>
            <Placeholder>Paste the changed text</Placeholder>
        </PaneRow>
    ),
    work: {
        title: 'Comparing',
        steps: [
            { label: 'Read both texts', seconds: 1 },
            { label: 'Compare the lines', seconds: 6, total: 120000, unit: 'lines' },
            { label: 'Mark the changes', seconds: 1 },
        ],
    },
    error: {
        title: 'The texts are the same',
        detail: 'No differences, even counting whitespace.',
        action: 'Edit one side',
    },
    warning: {
        title: 'Different line endings',
        detail: 'One side uses Windows line endings. Ignore whitespace hides that difference.',
    },
};

const ORIGINAL = ['Shipping takes 3 days.', '− Returns within 14 days.', 'Support by email.'];
const CHANGED = [
    'Shipping takes 3 days.',
    '+ Returns within 30 days.',
    'Support by email.',
    '+ Live chat on weekdays.',
];
const UNIFIED = [ORIGINAL[0], ORIGINAL[1], CHANGED[1], ORIGINAL[2], CHANGED[3]];

type Tone = 'added' | 'removed';

const SAMPLES: Record<
    string,
    {
        left: string[];
        right: string[];
        leftTones: (Tone | undefined)[];
        rightTones: (Tone | undefined)[];
        downloads: string[];
    }
> = {
    compare: {
        left: ['{', '  "id": "A1",', '−  "total": 120,', '  "status": "paid"', '}'],
        right: [
            '{',
            '  "id": "A1",',
            '+  "total": 135,',
            '  "status": "paid",',
            '+  "coupon": "WINTER"',
            '}',
        ],
        leftTones: [undefined, undefined, 'removed'],
        rightTones: [undefined, undefined, 'added', undefined, 'added'],
        downloads: ['JSON Patch', 'HTML report'],
    },
};

const HISTORY: HistorySeed[] = [
    { label: 'Paste the original', kind: 'open', minutesAgo: 27 },
    { label: 'Paste the changed text', kind: 'open', minutesAgo: 26 },
    { label: 'Ignore whitespace', kind: 'setting', minutesAgo: 13 },
    { label: 'Side by side', kind: 'setting', minutesAgo: 5 },
];

export function TextComparePage({ title = 'Text diff', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const sample = identity ? SAMPLES[identity.id] : undefined;
    const left = sample?.left ?? ORIGINAL;
    const right = sample?.right ?? CHANGED;
    const leftTones = sample?.leftTones ?? [undefined, 'removed'];
    const rightTones = sample?.rightTones ?? [undefined, 'added', undefined, 'added'];
    const [change, setChange] = useState(1);
    const json = identity?.id === 'compare';
    const markdown = identity?.id === 'md-compare';
    const live = json || markdown;
    if (identity?.id === 'pdf-workflow-compare')
        return <PdfComparePage title={title} tasks={tasks} state={state} />;
    return (
        <ToolWorkspace
            history={
                live
                    ? [
                          {
                              label: `Paste the original ${json ? 'JSON' : 'Markdown'}`,
                              kind: 'open',
                              minutesAgo: 8,
                          },
                          {
                              label: `Paste the changed ${json ? 'JSON' : 'Markdown'}`,
                              kind: 'open',
                              minutesAgo: 7,
                          },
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
                items: (sample?.downloads ?? ['Patch (.diff)', 'HTML report']).map((label) => ({
                    label,
                })),
            }}
            options={
                <>
                    <ToggleGroup type="single" defaultValue="side" aria-label="View">
                        <ToggleGroupItem value="side">Side by side</ToggleGroupItem>
                        <ToggleGroupItem value="unified">Unified</ToggleGroupItem>
                    </ToggleGroup>
                    <Label kind="inline">
                        <Checkbox defaultChecked />
                        Ignore whitespace
                    </Label>
                    <Label kind="inline">
                        <Checkbox />
                        Ignore case
                    </Label>
                    <BarSpacer />
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Previous change"
                        disabled={change === 1}
                        onClick={() => setChange(change - 1)}
                    >
                        <HugeiconsIcon icon={ArrowUp02Icon} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Next change"
                        disabled={change === 3}
                        onClick={() => setChange(change + 1)}
                    >
                        <HugeiconsIcon icon={ArrowDown01Icon} />
                    </Button>
                    <StatusNote>Change {change} of 3</StatusNote>
                </>
            }
            main={(size) =>
                live ? (
                    <JsonDiffMain phone={size === 'phone'} />
                ) : size === 'phone' ? (
                    <Pane>
                        <CodeSurface>
                            <CodeBlock
                                lines={sample ? right : UNIFIED}
                                tones={
                                    sample
                                        ? rightTones
                                        : [undefined, 'removed', 'added', undefined, 'added']
                                }
                            />
                        </CodeSurface>
                    </Pane>
                ) : (
                    <PaneRow>
                        <Pane>
                            <CodeSurface>
                                <CodeBlock lines={left} tones={leftTones} />
                            </CodeSurface>
                        </Pane>
                        <Pane>
                            <CodeSurface>
                                <CodeBlock lines={right} tones={rightTones} />
                            </CodeSurface>
                        </Pane>
                    </PaneRow>
                )
            }
            status={
                live ? (
                    <JsonDiffStatus />
                ) : (
                    <>
                        <StatusNote tone="danger">1 removed</StatusNote>
                        <StatusNote tone="success">2 added</StatusNote>
                        <BarSpacer />
                        <StatusNote>3 changes</StatusNote>
                    </>
                )
            }
        />
    );
}
