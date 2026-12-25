import { useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { TextXformStatus } from '@/components/page-types/text-xform-status';
import { TEXT_XFORM_TOOLS, type TextXformTool } from '@/components/page-types/text-xform-tools';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Badge } from '@/components/ui/badge';
import { PaneRow, Placeholder, StatusNote } from '@/components/ui/code';
import { SearchSelect } from '@/components/ui/search-select';
import { BarSpacer } from '@/components/ui/workspace';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useDelayed } from '@/hooks/use-delayed';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import {
    CLEAN_STEP_HINTS,
    CLEAN_STEP_IDS,
    CLEAN_STEPS,
    cleanLines,
    type CleanStep,
} from '@/lib/text-lines';
import type { HistorySeed } from '@/lib/tool-history';
import { downloadText } from '@/lib/download';
import { sourcePrompt } from '@/lib/text-import';
import { extensionFor, fileNameFor } from '@/lib/shown-result';
import { useToolRun, runMessage } from '@/hooks/use-tool-run';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { LANGUAGES } from '@/lib/translate';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Placeholder>
                {t('Paste or type text, or drop a .txt, .md or .csv file up to 5 MB')}
            </Placeholder>
            <ResultEmpty
                title="The cleaned text will appear here"
                hint="Paste or type text, or drop a .txt, .md or .csv file up to 5 MB"
            />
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
const STEPS: CleanStep[] = ['sort', 'duplicates', 'trim-lines'];

const isStep = (value: unknown): value is CleanStep =>
    typeof value === 'string' && (CLEAN_STEP_IDS as string[]).includes(value);

const HISTORY: HistorySeed[] = [
    { label: 'Paste 2.1 million lines', kind: 'open', minutesAgo: 21 },
    { label: 'Sort A to Z', kind: 'setting', minutesAgo: 20 },
    { label: 'Remove duplicates', kind: 'run', minutesAgo: 19 },
    { label: 'Trim each line', kind: 'setting', minutesAgo: 4 },
];

const NO_VALUES: Record<string, ToolValue> = {};

const inSentence = (title: string) => (/^\p{Lu}{2}/u.test(title) ? title : title.toLowerCase());

const waitingFor = (title: string) =>
    title in LANGUAGES
        ? `The ${title} text will appear here`
        : `The ${inSentence(title)}${/(ed|^Visible)$/.test(title) ? ' text' : ''} will appear here`;

console.assert(
    inSentence('URLs') === 'URLs' && inSentence('Sorted') === 'sorted',
    'abbreviations keep their capitals in a sentence',
);

console.assert(
    waitingFor('Sorted') === 'The sorted text will appear here' &&
        waitingFor('URLs') === 'The URLs will appear here',
    'a result named by what was done to it reads as text',
);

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
    const [draftSteps, setDraftSteps] = useState(STEPS);
    const cleaner = definition?.id === 'text-cleaner' && identity;
    const chosen = run.options.steps;
    const steps =
        cleaner && Array.isArray(chosen) ? chosen.filter(isStep) : cleaner ? [] : draftSteps;
    const setSteps = (next: CleanStep[]) =>
        cleaner ? remember(cleaner.id, 'steps', JSON.stringify(next)) : setDraftSteps(next);
    const result = cleanLines(INPUT, steps);
    const summary = `${INPUT.length} lines → ${result.length}`;
    const fallback = { input: INPUT, result, resultTitle: 'Result', summary };
    const words = result.join(' ').split(/\s+/).filter(Boolean).length;
    const known = identity ? TEXT_XFORM_TOOLS[identity.id] : undefined;
    const loads = Boolean(definition && known?.loads);
    const held = loads && run.previous !== undefined ? run.previous : undefined;
    const settled = run.status === 'ready' ? run.result : held;
    const firstLoad = useDelayed(loads && run.status === 'work' && held === undefined);
    const skeleton =
        firstLoad && known
            ? (known.run?.(typed.split('\n'), (key) => run.options[key] as ToolValue).result
                  ?.length ?? 3)
            : undefined;
    const listed: TextXformTool | undefined =
        definition && known
            ? {
                  ...known,
                  input: typed.split('\n'),
                  result: settled !== undefined ? String(settled).split('\n') : [],
                  resultTitle:
                      known.run?.(['x'], (key) => run.options[key] as ToolValue).resultTitle ||
                      known.resultTitle ||
                      'Result',
                  summary: run.summary.join(' · ') || sourcePrompt(),
                  cards:
                      run.status === 'error' ||
                      (known.cardsWhen && !known.cardsWhen((key) => run.options[key] as ToolValue))
                          ? undefined
                          : known.cards,
                  run: undefined,
              }
            : known;
    const tool = listed;
    const states: ToolStates = {
        ...STATES,
        empty: tool?.waiting ? (
            <PaneRow>
                <Placeholder>{t('Paste or type text, one idea per line')}</Placeholder>
                <ResultEmpty title={tool.waiting} hint="Paste or type text, one idea per line" />
            </PaneRow>
        ) : tool ? (
            <PaneRow>
                <Placeholder>{t('Paste or type text, or drop a .txt file up to 5 MB')}</Placeholder>
                <ResultEmpty
                    title={waitingFor(tool.resultTitle)}
                    hint="Paste or type text, or drop a .txt file up to 5 MB"
                />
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
            guide={tool?.guide}
            state={
                definition && (!state || state === 'ready')
                    ? run.status === 'error'
                        ? 'error'
                        : run.status === 'work' && !loads
                          ? 'work'
                          : 'ready'
                    : state
            }
            states={definition && run.error ? { ...states, error: runMessage(run) } : states}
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
                    <SearchSelect
                        label="Cleaning steps"
                        placeholder={
                            steps.length ? t('Add or remove steps') : t('Add a cleaning step')
                        }
                        picked={steps}
                        options={CLEAN_STEP_IDS.map((step) => ({
                            value: step,
                            label: CLEAN_STEPS[step],
                            hint: CLEAN_STEP_HINTS[step],
                        }))}
                        onValueChange={(step) => {
                            if (!isStep(step)) return;
                            setSteps(
                                steps.includes(step)
                                    ? steps.filter((item) => item !== step)
                                    : [...steps, step],
                            );
                        }}
                    />
                    {steps.map((step) => (
                        <Badge
                            key={step}
                            tone="success"
                            onRemove={() => setSteps(steps.filter((item) => item !== step))}
                            removeLabel={`Remove ${CLEAN_STEPS[step]}`}
                        >
                            {CLEAN_STEPS[step]}
                        </Badge>
                    ))}
                </>
            }
            main={(size) => (
                <TextXformMain
                    size={size}
                    tool={tool}
                    fallback={fallback}
                    pasted={pasted}
                    onPaste={() => setPasted(true)}
                    skeleton={skeleton}
                    group={String(run.options.group ?? 'all')}
                    problem={run.error}
                    editor={
                        definition && identity
                            ? {
                                  value: typed,
                                  onChange: (text) => remember(identity.id, 'text', text),
                                  waiting: waitingFor(tool?.resultTitle || 'Result'),
                              }
                            : undefined
                    }
                />
            )}
            status={
                tool ? (
                    <TextXformStatus
                        tool={tool}
                        fallback={fallback}
                        pasted={pasted}
                        text={definition ? typed : undefined}
                    />
                ) : (
                    <>
                        <StatusNote>{pasted ? t('Pasted from the clipboard') : summary}</StatusNote>
                        <StatusNote>
                            {words === 1 ? '1 word' : t('{{a}} words', { a: words })}
                        </StatusNote>
                        <StatusNote>{t('Reading time 1 s')}</StatusNote>
                        <BarSpacer />
                        <StatusNote>{t('Ln 2, Col 4')}</StatusNote>
                    </>
                )
            }
        />
    );
}
