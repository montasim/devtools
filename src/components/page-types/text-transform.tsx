import { Search01Icon } from '@hugeicons/core-free-icons';
import { useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { TextXformStatus } from '@/components/page-types/text-xform-status';
import { TEXT_XFORM_TOOLS, type TextXformTool } from '@/components/page-types/text-xform-tools';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { PaneRow, Placeholder, StatusNote } from '@/components/ui/code';
import { Input } from '@/components/ui/input';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { runSteps, stepsMatching } from '@/lib/text-steps';
import type { HistorySeed } from '@/lib/tool-history';
import { downloadText } from '@/lib/download';
import { extensionFor, fileNameFor } from '@/lib/shown-result';
import { useToolRun } from '@/hooks/use-tool-run';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Placeholder>Paste or type text, or drop a .txt, .md or .csv file</Placeholder>
            <Placeholder tone="muted">The cleaned text will appear here</Placeholder>
        </PaneRow>
    ),
    work: {
        title: 'Sorting 2.1 million lines',
        steps: [
            { label: 'Read the lines', seconds: 2, total: 2100000, unit: 'lines' },
            { label: 'Sort them', seconds: 4 },
            { label: 'Remove duplicates', seconds: 1.5 },
        ],
    },
    error: {
        title: 'Nothing to change',
        detail: 'The text has no duplicate lines and is already sorted.',
        action: 'Remove a step',
    },
    warning: {
        title: 'Long text',
        detail: '4.2 MB. Results update after you stop typing for a moment.',
    },
};

const INPUT = ['pear  ', 'apple', 'pear', '  fig', 'apple'];
const STEPS = ['Sort A–Z', 'Remove duplicates', 'Trim'];

const HISTORY: HistorySeed[] = [
    { label: 'Paste 2.1 million lines', kind: 'open', minutesAgo: 21 },
    { label: 'Sort A to Z', kind: 'setting', minutesAgo: 20 },
    { label: 'Remove duplicates', kind: 'run', minutesAgo: 19 },
    { label: 'Trim each line', kind: 'setting', minutesAgo: 4 },
];

const NO_VALUES: Record<string, ToolValue> = {};

export function TextTransformPage({ title = 'Text cleaner', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const definition = toolDefinition(identity?.id);
    const values = useToolValuesStore((store) =>
        definition ? (store.tools[definition.id] ?? NO_VALUES) : NO_VALUES,
    );
    const remember = useToolValuesStore((store) => store.set);
    const typed = typeof values.text === 'string' ? values.text : '';
    const run = useToolRun(definition, typed, values);
    const [pasted, setPasted] = useState(false);
    const [steps, setSteps] = useState(STEPS);
    const [adding, setAdding] = useState('');
    const matches = adding.trim() ? stepsMatching(adding, steps) : [];
    const result = runSteps(INPUT, steps);
    const summary = `${INPUT.length} lines → ${result.length}`;
    const fallback = { input: INPUT, result, resultTitle: 'Result', summary };
    const words = result.join(' ').split(/\s+/).filter(Boolean).length;
    const known = identity ? TEXT_XFORM_TOOLS[identity.id] : undefined;
    const listed: TextXformTool | undefined =
        definition && known
            ? {
                  ...known,
                  input: typed.split('\n'),
                  result: run.status === 'ready' ? String(run.result).split('\n') : [],
                  resultTitle:
                      known.run?.(['x'], (key) => run.options[key] as ToolValue).resultTitle ||
                      'Result',
                  summary: run.summary.join(' · ') || 'Paste or type text',
                  run: undefined,
              }
            : known;
    const tool: TextXformTool | undefined =
        listed && identity?.id === 'text-cleaner'
            ? {
                  ...listed,
                  run: (input) => {
                      const lines = input ?? listed.input;
                      const cleaned = runSteps(lines, steps);
                      return {
                          result: cleaned,
                          summary: `${lines.length} lines → ${cleaned.length} · ${steps.join(', ') || 'no steps'}`,
                      };
                  },
              }
            : listed;
    const states: ToolStates = {
        ...STATES,
        empty: tool?.waiting ? (
            <PaneRow>
                <Placeholder>Paste or type text, one idea per line</Placeholder>
                <Placeholder tone="muted">{tool.waiting}</Placeholder>
            </PaneRow>
        ) : tool ? (
            <PaneRow>
                <Placeholder>Paste or type text, or drop a .txt file</Placeholder>
                <Placeholder tone="muted">
                    The {tool.resultTitle.toLowerCase()} will appear here
                </Placeholder>
            </PaneRow>
        ) : (
            STATES.empty
        ),
        work:
            tool?.work ??
            (tool
                ? {
                      title: title,
                      steps: [
                          { label: 'Read the lines', seconds: 0.5 },
                          { label: 'Write the result', seconds: 0.5 },
                      ],
                  }
                : STATES.work),
        error:
            tool?.error ??
            (tool
                ? { title: 'Nothing to convert', detail: 'The input is empty. Paste or type text.' }
                : STATES.error),
    };
    return (
        <ToolWorkspace
            history={
                tool?.history ??
                (tool
                    ? [
                          { label: 'Paste the text', kind: 'open', minutesAgo: 6 },
                          { label: title, kind: 'run', minutesAgo: 5 },
                      ]
                    : HISTORY)
            }
            run={run}
            state={
                definition && (!state || state === 'ready')
                    ? run.status === 'error'
                        ? 'error'
                        : run.status === 'work'
                          ? 'work'
                          : 'ready'
                    : state
            }
            states={
                definition && run.error
                    ? { ...states, error: { title: run.error.title, detail: run.error.detail } }
                    : states
            }
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: definition
                    ? definition.downloads.map((label) => ({
                          label,
                          onSelect: () =>
                              run.status === 'ready'
                                  ? downloadText(
                                        fileNameFor(title, extensionFor(label)),
                                        definition.emailText(run.result),
                                    )
                                  : undefined,
                      }))
                    : [{ label: 'Text' }, { label: 'Markdown' }],
            }}
            options={
                <>
                    <Input
                        icon={Search01Icon}
                        width="wide"
                        placeholder="Add a transform"
                        aria-label="Add a transform"
                        value={adding}
                        onChange={(event) => setAdding(event.target.value)}
                        aria-invalid={Boolean(adding.trim()) && !matches.length}
                        onKeyDown={(event) => {
                            const first = matches[0];
                            if (event.key === 'Enter' && first) {
                                setSteps([...steps, first]);
                                setAdding('');
                            }
                            if (event.key === 'Escape') setAdding('');
                        }}
                    />
                    {steps.map((step) => (
                        <Badge
                            key={step}
                            tone="success"
                            onRemove={() => setSteps(steps.filter((item) => item !== step))}
                            removeLabel={`Remove ${step}`}
                        >
                            {step}
                        </Badge>
                    ))}
                    {adding.trim() && !matches.length ? (
                        <Badge tone="warning">No transform matches “{adding.trim()}”</Badge>
                    ) : (
                        matches
                            .slice(0, 3)
                            .map((name, index) => (
                                <Badge key={name}>{index ? name : `↵ ${name}`}</Badge>
                            ))
                    )}
                </>
            }
            main={(size) => (
                <TextXformMain
                    size={size}
                    tool={tool}
                    fallback={fallback}
                    pasted={pasted}
                    onPaste={() => setPasted(true)}
                    editor={
                        definition && identity
                            ? {
                                  value: typed,
                                  onChange: (text) => remember(identity.id, 'text', text),
                                  waiting: `The ${tool?.resultTitle.toLowerCase() || 'result'} will appear here`,
                              }
                            : undefined
                    }
                />
            )}
            status={
                tool ? (
                    <TextXformStatus tool={tool} fallback={fallback} pasted={pasted} />
                ) : (
                    <>
                        <StatusNote>{pasted ? 'Pasted from the clipboard' : summary}</StatusNote>
                        <StatusNote>{words === 1 ? '1 word' : `${words} words`}</StatusNote>
                        <StatusNote>Reading time 1 s</StatusNote>
                        <BarSpacer />
                        <StatusNote>Ln 2, Col 4</StatusNote>
                    </>
                )
            }
        />
    );
}
