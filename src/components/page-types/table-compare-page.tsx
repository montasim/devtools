import { useMemo } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextCompareLive } from '@/components/page-types/text-compare-live';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeSurface, CopyButton, Pane, StatusNote } from '@/components/ui/code';
import { CodeLinesSkeleton } from '@/components/ui/code-lines-skeleton';
import { MoreRows } from '@/components/ui/data-table';
import { DiffLines } from '@/components/ui/diff-lines';
import { ResultEmpty } from '@/components/ui/result-empty';
import { SkeletonRegion } from '@/components/ui/skeleton';
import { useKeptSteps } from '@/hooks/use-kept-steps';
import { useOwnValues } from '@/hooks/use-own-values';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { DEV_LIVE_PAGES } from '@/lib/dev-guides';
import { saveAsExcel } from '@/lib/excel-saves';
import { t } from '@/lib/language';
import { TABLE_LIMIT } from '@/lib/open-workbook';
import { isPrivateKey } from '@/lib/private-key';
import { downloadResult } from '@/lib/result-downloads';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import type { TableComparison } from '@/tools/data/compare-tables';
import { toolDefinition } from '@/tools/index';

const ID = 'compare-tables';
const NO_IGNORE = { space: false, fold: false, order: false };
const MOST_LINES = 2000;

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

export function TableComparePage({ title = 'Compare tables', tasks, state }: PageTypeProps) {
    const values = useOwnValues(ID);
    const store = useToolValuesStore((state) => state.set);
    const [secrets, setSecrets] = useTypedSecrets(ID);
    const note = useKeptSteps<Record<string, ToolValue>>(ID, '$text', ID, setSecrets);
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
        const { [key]: old, ...others } = secrets;
        const next = held ? { ...others, [key]: text } : others;
        if (old || held) note(secrets, next);
        setSecrets(next);
        store(ID, key, held ? '' : text);
    };
    const pair = useMemo(() => (a.trim() && b.trim() ? { a, b } : undefined), [a, b]);
    const run = useToolRun(tool, pair, values);
    const setup = DEV_LIVE_PAGES[ID];
    const found = (run.status === 'ready' ? run.result : pair && run.previous) as
        TableComparison | undefined;
    const text = found?.lines.join('\n') ?? '';
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.5 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    const save = (label: string) => {
        if (run.status !== 'ready' || !found) return;
        if (label.startsWith('Excel')) return saveAsExcel(title, found.output, ',');
        downloadResult(title, label, found.output, label === 'CSV' ? found.output : text);
    };
    const left = found ? found.lines.length - MOST_LINES : 0;
    const result = run.error ? (
        <ResultEmpty title={run.error.title} hint={run.error.detail} />
    ) : !found ? (
        <CodeSurface>
            <SkeletonRegion label={setup.work}>
                <CodeLinesSkeleton count={6} />
            </SkeletonRegion>
        </CodeSurface>
    ) : !found.lines.length ? (
        found.identical ? (
            <ResultEmpty title="No differences" hint="Every row and value is the same" />
        ) : (
            <ResultEmpty title="Nothing to list" hint={found.notes.join(' · ')} />
        )
    ) : (
        <Pane title={setup.resultTitle} actions={<CopyButton text={text} />}>
            <CodeSurface>
                <DiffLines lines={found.lines.slice(0, MOST_LINES)} numbered={false} wrap />
                {left > 0 ? (
                    <MoreRows>
                        {t('{{a}} more {{b}}; a download has them all', {
                            a: left.toLocaleString('en'),
                            b: left === 1 ? 'change' : 'changes',
                        })}
                    </MoreRows>
                ) : null}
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
                items: (definition?.downloads ?? []).map((label) => ({
                    label,
                    onSelect: () => save(label),
                })),
            }}
            main={(size) => (
                <TextCompareLive
                    phone={size === 'phone'}
                    a={a}
                    b={b}
                    onA={(next) => write('a', next)}
                    onB={(next) => write('b', next)}
                    what="table"
                    limit={TABLE_LIMIT}
                    ignore={NO_IGNORE}
                    wrap={false}
                    result={result}
                />
            )}
            status={<StatusNote>{run.summary.join(' · ') || setup.hint}</StatusNote>}
        />
    );
}
