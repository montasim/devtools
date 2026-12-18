import { ArrowDown01Icon, ArrowUp02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import { JsonDiffMain } from '@/components/page-types/json-diff-main';
import { JsonDiffStatus } from '@/components/page-types/json-diff-status';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfComparePage } from '@/components/page-types/pdf-compare';
import { TextCompareLive } from '@/components/page-types/text-compare-live';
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
import { useToolRun, runMessage } from '@/hooks/use-tool-run';
import { downloadText } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import { compareLines } from '@/lib/text-compare';
import type { TextComparison } from '@/lib/text-diff';
import type { HistorySeed } from '@/lib/tool-history';
import { settingsFor } from '@/lib/tool-settings';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';

const NO_VALUES: Record<string, ToolValue> = {};

const escapeHtml = (text: string) =>
    text.replace(
        /[&<>"]/g,
        (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch] ?? ch,
    );

const htmlReport = (title: string, result: TextComparison) =>
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(title)}</title><style>body{font:13px/1.6 ui-monospace,Menlo,Consolas,monospace;margin:24px;color:#1e293b}pre{margin:0}.add{background:#dcfce7}.del{background:#fee2e2}.hunk{color:#64748b}</style></head><body><h1>${escapeHtml(title)}</h1><p>${result.count} ${result.count === 1 ? 'change' : 'changes'}</p>${result.diff
        .split('\n')
        .map(
            (line) =>
                `<pre class="${line.startsWith('+') ? 'add' : line.startsWith('-') ? 'del' : line.startsWith('@@') ? 'hunk' : ''}">${escapeHtml(line) || ' '}</pre>`,
        )
        .join('')}</body></html>`;

console.assert(
    htmlReport('x', { identical: false, count: 1, changes: [], diff: '+<b>' }).includes(
        '<pre class="add">+&lt;b&gt;</pre>',
    ),
    'diff report escapes lines',
);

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
    const [view, setView] = useState('side');
    const json = identity?.id === 'json-diff';
    const markdown = identity?.id === 'markdown-diff';
    const definition = toolDefinition(identity?.id);
    const values = useToolValuesStore((store) =>
        definition ? (store.tools[definition.id] ?? NO_VALUES) : NO_VALUES,
    );
    const remember = useToolValuesStore((store) => store.set);
    const a = typeof values.a === 'string' ? values.a : '';
    const b = typeof values.b === 'string' ? values.b : '';
    const pair = useMemo(() => (a.trim() && b.trim() ? { a, b } : undefined), [a, b]);
    const run = useToolRun(definition, pair, values);
    const typing = Boolean(definition);
    const live = !typing && (json || markdown);
    const result = run.status === 'ready' ? (run.result as TextComparison) : undefined;
    const ignore = {
        space: run.options.ignoreSpace === true,
        fold: run.options.ignoreCase === true,
    };
    const catalogue = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    const shownSpace = typing ? ignore.space : space;
    const shownFold = typing ? ignore.fold : fold;
    const changeTotal = typing ? (result?.count ?? 0) : total;
    const shownChange = Math.min(picked, Math.max(changeTotal, 1));
    if (identity?.id === 'compare-pdfs')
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
            run={typing ? run : undefined}
            state={
                typing && (!state || state === 'ready')
                    ? run.status === 'error'
                        ? 'error'
                        : 'ready'
                    : state
            }
            states={typing && run.error ? { ...STATES, error: runMessage(run) } : STATES}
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
                    onSelect:
                        typing && result
                            ? () =>
                                  label.startsWith('Patch')
                                      ? downloadText(
                                            fileNameFor(title, 'diff'),
                                            result.diff || '',
                                            'text/x-diff',
                                        )
                                      : downloadText(
                                            fileNameFor(title, 'html'),
                                            htmlReport(title, result),
                                            'text/html',
                                        )
                            : undefined,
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
                            checked={shownSpace}
                            onCheckedChange={(next) =>
                                typing && definition
                                    ? remember(definition.id, 'ignoreSpace', next === true)
                                    : setSpace(next === true)
                            }
                        />
                        Ignore whitespace
                    </Label>
                    <Label kind="inline">
                        <Checkbox
                            checked={shownFold}
                            onCheckedChange={(next) =>
                                typing && definition
                                    ? remember(definition.id, 'ignoreCase', next === true)
                                    : setFold(next === true)
                            }
                        />
                        Ignore case
                    </Label>
                    <BarSpacer />
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Previous change"
                        disabled={shownChange <= 1}
                        onClick={() => setChange(shownChange - 1)}
                    >
                        <HugeiconsIcon icon={ArrowUp02Icon} />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        aria-label="Next change"
                        disabled={shownChange >= changeTotal}
                        onClick={() => setChange(shownChange + 1)}
                    >
                        <HugeiconsIcon icon={ArrowDown01Icon} />
                    </Button>
                    <StatusNote>
                        {changeTotal ? `Change ${shownChange} of ${changeTotal}` : 'No changes'}
                    </StatusNote>
                </>
            }
            main={(size) =>
                typing && definition ? (
                    <TextCompareLive
                        phone={size === 'phone'}
                        a={a}
                        b={b}
                        onA={(text) => remember(definition.id, 'a', text)}
                        onB={(text) => remember(definition.id, 'b', text)}
                        what={markdown ? 'Markdown' : 'text'}
                        ignore={ignore}
                        sideBySide={
                            catalogue
                                ? values['list-side-by-side'] === 'Side by side'
                                : view === 'side'
                        }
                        wrap={catalogue ? values['wrap-lines'] === true : false}
                    />
                ) : live ? (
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
                typing ? (
                    <StatusNote>
                        {run.summary.join(' · ') ||
                            `Paste the original and the changed ${markdown ? 'Markdown' : 'text'}`}
                    </StatusNote>
                ) : live ? (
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
