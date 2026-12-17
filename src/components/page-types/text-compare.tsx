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
import { compareLines } from '@/lib/text-compare';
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

const ORIGINAL = ['Shipping takes 3 days.', 'Returns within 14 days.', 'Support by email.'];
const CHANGED = [
    'Shipping takes 3 Days.',
    'Returns within 30 days.',
    'Support by  email.',
    'Live chat on weekdays.',
];

const DOWNLOADS: Record<string, string[]> = { compare: ['JSON Patch', 'HTML report'] };

const HISTORY: HistorySeed[] = [
    { label: 'Paste the original', kind: 'open', minutesAgo: 27 },
    { label: 'Paste the changed text', kind: 'open', minutesAgo: 26 },
    { label: 'Ignore whitespace', kind: 'setting', minutesAgo: 13 },
    { label: 'Side by side', kind: 'setting', minutesAgo: 5 },
];

export function TextComparePage({ title = 'Text diff', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const [space, setSpace] = useState(true);
    const [fold, setFold] = useState(false);
    const diff = compareLines(ORIGINAL, CHANGED, { space, fold });
    const total = diff.removed + diff.added;
    const [picked, setChange] = useState(1);
    const change = Math.min(picked, Math.max(total, 1));
    const [view, setView] = useState('side');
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
                items: (
                    (identity && DOWNLOADS[identity.id]) ?? ['Patch (.diff)', 'HTML report']
                ).map((label) => ({
                    label,
                })),
            }}
            options={
                <>
                    <ToggleGroup
                        type="single"
                        value={view}
                        onValueChange={(next) => next && setView(next)}
                        aria-label="View"
                    >
                        <ToggleGroupItem value="side">Side by side</ToggleGroupItem>
                        <ToggleGroupItem value="unified">Unified</ToggleGroupItem>
                    </ToggleGroup>
                    <Label kind="inline">
                        <Checkbox
                            checked={space}
                            onCheckedChange={(next) => setSpace(next === true)}
                        />
                        Ignore whitespace
                    </Label>
                    <Label kind="inline">
                        <Checkbox
                            checked={fold}
                            onCheckedChange={(next) => setFold(next === true)}
                        />
                        Ignore case
                    </Label>
                    <BarSpacer />
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Previous change"
                        disabled={change <= 1}
                        onClick={() => setChange(change - 1)}
                    >
                        <HugeiconsIcon icon={ArrowUp02Icon} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Next change"
                        disabled={change >= total}
                        onClick={() => setChange(change + 1)}
                    >
                        <HugeiconsIcon icon={ArrowDown01Icon} />
                    </Button>
                    <StatusNote>{total ? `Change ${change} of ${total}` : 'No changes'}</StatusNote>
                </>
            }
            main={(size) =>
                live ? (
                    <JsonDiffMain
                        phone={size === 'phone' || view === 'unified'}
                        ignore={{ space, fold }}
                    />
                ) : size === 'phone' || view === 'unified' ? (
                    <Pane>
                        <CodeSurface>
                            <CodeBlock lines={diff.unified.lines} tones={diff.unified.tones} />
                        </CodeSurface>
                    </Pane>
                ) : (
                    <PaneRow>
                        <Pane>
                            <CodeSurface>
                                <CodeBlock lines={diff.left.lines} tones={diff.left.tones} />
                            </CodeSurface>
                        </Pane>
                        <Pane>
                            <CodeSurface>
                                <CodeBlock lines={diff.right.lines} tones={diff.right.tones} />
                            </CodeSurface>
                        </Pane>
                    </PaneRow>
                )
            }
            status={
                live ? (
                    <JsonDiffStatus ignore={{ space, fold }} />
                ) : (
                    <>
                        <StatusNote tone="danger">{diff.removed} removed</StatusNote>
                        <StatusNote tone="success">{diff.added} added</StatusNote>
                        <BarSpacer />
                        <StatusNote>
                            {total
                                ? `${total} ${total === 1 ? 'change' : 'changes'}`
                                : 'No differences'}
                        </StatusNote>
                    </>
                )
            }
        />
    );
}
