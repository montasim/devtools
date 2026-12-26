import { CodeSurface } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { FindingList } from '@/components/ui/findings';
import { EditorColumn, EditorTab, EditorTabs } from '@/components/ui/ide';
import { ResultEmpty } from '@/components/ui/result-empty';
import { t } from '@/lib/language';
import { countOf } from '@/lib/text-tools';
import type { Side } from '@/stores/database';
import { ROWS_SHOWN, type Statement } from '@/tools/data/database';

const LONGEST_CELL = 200;

export const cellShown = (cell: string | null) =>
    cell === null ? 'NULL' : cell.length > LONGEST_CELL ? `${cell.slice(0, LONGEST_CELL)}…` : cell;

export function DatabaseResult({
    side,
    lists,
    chosen,
    start,
    onChoose,
    onLine,
}: {
    side: Side;
    lists: Statement[];
    chosen: number;
    start: number;
    onChoose: (at: number) => void;
    onLine: (line: number) => void;
}) {
    const { result, problem, note, missing } = side;
    const shown = lists[chosen];
    const line = result?.problem?.line;
    const changed = result?.statements.reduce((sum, one) => sum + (one.changed ?? 0), 0) ?? 0;
    const findings = [
        ...(problem ? [{ level: 'Error' as const, text: problem }] : []),
        ...(result?.problem
            ? [
                  {
                      level: 'Error' as const,
                      text: result.problem.text,
                      fix: result.problem.note,
                      ...(line
                          ? { place: t('Line {{a}}', { a: line }), onOpen: () => onLine(line) }
                          : {}),
                  },
              ]
            : []),
        ...(missing
            ? [
                  {
                      level: 'Warning' as const,
                      text: 'The .sql file doesn’t hold everything',
                      fix: t('Not saved: {{a}}', { a: missing.join(', ') }),
                  },
              ]
            : []),
        ...(note ? [{ level: 'Tip' as const, text: note }] : []),
    ];
    return (
        <EditorColumn>
            {findings.length ? <FindingList findings={findings} /> : null}
            {lists.length > 1 ? (
                <EditorTabs label="Results">
                    {lists.map((_, at) => (
                        <EditorTab key={at} active={at === chosen} onClick={() => onChoose(at)}>
                            {t('Result {{a}}', { a: at + 1 })}
                        </EditorTab>
                    ))}
                </EditorTabs>
            ) : null}
            {shown?.rows.length ? (
                <DataTable
                    columns={['#', ...shown.columns]}
                    rows={shown.rows
                        .slice(start, start + ROWS_SHOWN)
                        .map((row, at) => [
                            (start + at + 1).toLocaleString('en'),
                            ...row.map(cellShown),
                        ])}
                />
            ) : shown ? (
                <CodeSurface>
                    <ResultEmpty title="No rows" hint={shown.columns.join(', ')} />
                </CodeSurface>
            ) : result?.statements.length && !result.problem ? (
                <CodeSurface>
                    <ResultEmpty
                        title="Done"
                        hint={[
                            t(countOf(result.statements.length, 'statement')),
                            ...(changed ? [t(countOf(changed, 'changed row'))] : []),
                        ].join(' · ')}
                    />
                </CodeSurface>
            ) : findings.length ? null : (
                <CodeSurface>
                    <ResultEmpty
                        title="The rows will appear here"
                        hint="Write SQL and press Run, or open a file"
                    />
                </CodeSurface>
            )}
        </EditorColumn>
    );
}
