import { useMemo } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextCompareLive } from '@/components/page-types/text-compare-live';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeBlock, CodeSurface, CopyButton, Pane, StatusNote } from '@/components/ui/code';
import { DiffLines } from '@/components/ui/diff-lines';
import { FindingList } from '@/components/ui/findings';
import { ResultEmpty } from '@/components/ui/result-empty';
import { useOwnValues } from '@/hooks/use-own-values';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { DEV_LIVE_PAGES } from '@/lib/dev-guides';
import { downloadText } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import { isPrivateKey } from '@/lib/private-key';
import { useToolValuesStore } from '@/stores/tool-values';
import type { SchemaChange, SchemaComparison } from '@/tools/dev/schema-compare';
import { toolDefinition } from '@/tools/index';

const ID = 'schema-compare';
const NO_IGNORE = { space: false, fold: false, order: false };
const LEVELS = { 'Deletes data': 'Error', 'May fail': 'Warning', Safe: 'Tip' } as const;

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

const risky = (change: SchemaChange) => change.risk !== 'Safe';

export function SchemaComparePage({ title = 'Schema compare', tasks, state }: PageTypeProps) {
    const values = useOwnValues(ID);
    const store = useToolValuesStore((state) => state.set);
    const [secrets, setSecrets] = useTypedSecrets(ID);
    const a = textOf(secrets.a) || textOf(values.a);
    const b = textOf(secrets.b) || textOf(values.b);
    const isHeld = Boolean(secrets.a || secrets.b);
    const definition = toolDefinition(ID);
    const tool = useMemo(
        () => (definition && isHeld ? { ...definition, effects: 'secret' as const } : definition),
        [definition, isHeld],
    );
    const write = (key: 'a' | 'b', text: string) => {
        const held = isPrivateKey(text);
        setSecrets((current) => ({ ...current, [key]: held ? text : '' }));
        store(ID, key, held ? '' : text);
    };
    const pair = useMemo(() => (a.trim() && b.trim() ? { a, b } : undefined), [a, b]);
    const run = useToolRun(tool, pair, values);
    const setup = DEV_LIVE_PAGES[ID];
    const found = (run.status === 'ready' ? run.result : pair && run.previous) as
        SchemaComparison | undefined;
    const view = String(values.view);
    const script =
        view === 'Migration' ? found?.migration : view === 'Way back' ? found?.rollback : undefined;
    const shown = script ?? found?.changes.map((change) => change.line).join('\n') ?? '';
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.5 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    const save = (label: string, name: string, extension: string, text?: string) => ({
        label,
        onSelect: () => {
            if (text && run.status === 'ready') downloadText(fileNameFor(name, extension), text);
        },
    });
    const notes = found?.notes.map((text) => ({ level: 'Tip' as const, text })) ?? [];
    const result = run.error ? (
        <ResultEmpty title={run.error.title} hint={run.error.detail} />
    ) : !found ? null : found.identical ? (
        <>
            <ResultEmpty title="No differences" hint="Both schemas describe the same tables" />
            <FindingList findings={notes} />
        </>
    ) : (
        <Pane title={view} actions={<CopyButton text={shown} />}>
            <CodeSurface pad={script === undefined ? 'none' : undefined}>
                {script === undefined ? (
                    <>
                        <FindingList
                            findings={[
                                ...found.changes.filter(risky).map((change) => ({
                                    level: LEVELS[change.risk],
                                    place: change.risk,
                                    text: change.note ?? change.line,
                                    fix: change.note ? change.line : undefined,
                                })),
                                ...notes,
                            ]}
                        />
                        <CodeSurface>
                            <DiffLines
                                lines={found.changes.map((change) => change.line)}
                                numbered={false}
                                wrap
                            />
                        </CodeSurface>
                    </>
                ) : (
                    <CodeBlock lines={script.split('\n')} />
                )}
            </CodeSurface>
        </Pane>
    );
    return (
        <ToolWorkspace
            exactFormats
            run={run}
            guide={setup.guide}
            state={
                !state || state === 'ready' ? (run.status === 'error' ? 'error' : 'ready') : state
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    ...(found?.identical
                        ? []
                        : [
                              save(
                                  'Migration (.sql)',
                                  `${title} migration`,
                                  'sql',
                                  found?.migration,
                              ),
                              save('Way back (.sql)', `${title} way back`, 'sql', found?.rollback),
                          ]),
                    save('Text (.txt)', title, 'txt', found?.report),
                ],
            }}
            main={(size) => (
                <TextCompareLive
                    phone={size === 'phone'}
                    a={a}
                    b={b}
                    onA={(text) => write('a', text)}
                    onB={(text) => write('b', text)}
                    what="CREATE TABLE statements"
                    ignore={NO_IGNORE}
                    wrap={false}
                    result={result}
                />
            )}
            status={<StatusNote>{run.summary.join(' · ') || setup.hint}</StatusNote>}
        />
    );
}
