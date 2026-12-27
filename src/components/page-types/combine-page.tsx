import { useEffect, useMemo, useRef, useState } from 'react';

import { DataResult } from '@/components/page-types/data-result';
import { DataResultDetails } from '@/components/page-types/data-result-details';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { TableTabs } from '@/components/ui/table-tabs';
import { BarSpacer } from '@/components/ui/workspace';
import { useDataView } from '@/hooks/use-data-view';
import { useKeptSteps } from '@/hooks/use-kept-steps';
import { useOwnValues } from '@/hooks/use-own-values';
import { runMessage, useToolRun } from '@/hooks/use-tool-run';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { atMostTables, keepTables, named, type NamedTable } from '@/lib/combined-tables';
import { saveView } from '@/lib/data-saves';
import { DEV_LIVE_PAGES } from '@/lib/dev-guides';
import { t } from '@/lib/language';
import { TABLE_LIMIT, tablesIn } from '@/lib/open-workbook';
import { downloadResult } from '@/lib/result-downloads';
import type { ToolValue } from '@/stores/tool-values';
import { TABLE_KEYS, type CombinedTable, type TableTexts } from '@/tools/data/combine';
import { toolDefinition } from '@/tools/index';

const ID = 'combine-tables';
const MOST = TABLE_KEYS.length;

const textOf = (value: unknown) => (typeof value === 'string' ? value : '');

const plainNames = (value: unknown): string[] => {
    try {
        const list: unknown = JSON.parse(textOf(value) || '[]');
        return Array.isArray(list) ? list.map(textOf) : [];
    } catch {
        return textOf(value)
            .split(',')
            .map((name) => name.trim());
    }
};

export function CombinePage({ title = 'Combine tables', tasks, state }: PageTypeProps) {
    const values = useOwnValues(ID);
    const [secrets, setSecrets] = useTypedSecrets(ID);
    const note = useKeptSteps<Record<string, ToolValue>>(ID, '$text', ID, setSecrets);
    const [open, setOpen] = useState(0);
    const [shownTabs, setShownTabs] = useState(2);
    const [pasted, setPasted] = useState(false);
    const names = plainNames(values.tableNames);
    const texts = useMemo(
        () => TABLE_KEYS.map((key) => textOf(secrets[key]) || textOf(values[key])),
        [secrets, values],
    );
    const count = Math.min(MOST, Math.max(2, shownTabs, texts.findLastIndex(Boolean) + 1));
    const tables = named(
        texts.slice(0, count).map((text, at) => ({ name: names[at] ?? '', text })),
    );
    const at = Math.min(open, count - 1);
    const latest = useRef({ tables, at });
    useEffect(() => {
        latest.current = { tables, at };
    });
    const isHeld = TABLE_KEYS.some((key) => Boolean(secrets[key]));
    const definition = toolDefinition(ID);
    const tool = useMemo(
        () => (definition && isHeld ? { ...definition, effects: 'secret' as const } : definition),
        [definition, isHeld],
    );
    const write = (given: NamedTable[]) => {
        const next = keepTables(given);
        if (isHeld || Object.keys(next).length) note(secrets, next);
        setSecrets(next);
        setShownTabs(given.length);
    };
    const input = useMemo(
        () =>
            texts.some((text) => text.trim())
                ? (Object.fromEntries(
                      TABLE_KEYS.flatMap((key, place) =>
                          texts[place]?.trim() ? [[key, texts[place]]] : [],
                      ),
                  ) as TableTexts)
                : undefined,
        [texts],
    );
    const isAlone = input && Object.keys(input).length < 2;
    const run = useToolRun(tool, isAlone ? undefined : input, values);
    const report = (run.status === 'ready' ? run.result : input && !isAlone && run.previous) as
        CombinedTable | undefined;
    const result = report?.output ?? '';
    const data = useDataView(ID, values, result);
    const setup = DEV_LIVE_PAGES[ID];
    const summary =
        run.summary.join(' · ') || (isAlone ? t('Add a second table to combine them') : setup.hint);
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 0.5 }] },
        error: runMessage(run),
        warning: { title: 'Long text', detail: 'Results update after you stop typing.' },
    };
    const take = async (files: File[]) => {
        const found = (await Promise.all(files.map((file) => tablesIn(ID, file)))).flat();
        const next = [...latest.current.tables];
        let place = latest.current.at;
        for (const table of found) {
            while (next[place]?.text.trim()) place++;
            next[place] = table;
        }
        atMostTables(next.length);
        write(next);
        setOpen(place);
    };
    return (
        <ToolWorkspace
            run={run}
            guide={setup.guide}
            secrets={secrets}
            onSecret={(key, value) => setSecrets((current) => ({ ...current, [key]: value }))}
            state={
                !state || state === 'ready'
                    ? run.status === 'error'
                        ? 'error'
                        : run.status === 'work'
                          ? 'work'
                          : 'ready'
                    : state
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (definition?.downloads ?? []).map((label) => ({
                    label,
                    onSelect: () => {
                        if (run.status !== 'ready') return;
                        const saving = saveView(ID, 'table', label, title, result, values);
                        if (!saving) downloadResult(title, label, result, result);
                        return saving;
                    },
                })),
            }}
            keepInspector={data.kind === 'table'}
            inspectorLabel="Details"
            inspector={data.kind === 'table' ? <DataResultDetails view={data} /> : undefined}
            main={(size) => (
                <TextXformMain
                    size={size}
                    tool={{
                        input: [],
                        result: result.split('\n'),
                        resultTitle: setup.resultTitle,
                        summary,
                        loads: setup.work,
                    }}
                    view={
                        data.kind && {
                            shown: <DataResult view={data} result={result} wrap={false} />,
                            copy: result,
                        }
                    }
                    problem={
                        run.status === 'error'
                            ? run.error
                            : isAlone
                              ? {
                                    title: t('Add a second table'),
                                    detail: t('Choose the next tab, then paste or open it'),
                                }
                              : undefined
                    }
                    fallback={{ input: [], result: [], resultTitle: setup.resultTitle, summary }}
                    pasted={pasted}
                    onPaste={() => setPasted(true)}
                    editor={{
                        value: tables[at]?.text ?? '',
                        onChange: (text) =>
                            write(
                                tables.map((table, place) =>
                                    place === at ? { ...table, text } : table,
                                ),
                            ),
                        waiting: setup.waiting,
                        filled: Boolean(input),
                        label: tables[at]?.name,
                        what: 'a table',
                        limit: TABLE_LIMIT,
                        onFiles: take,
                        tabs: (
                            <TableTabs
                                names={tables.map(({ name }) => name)}
                                open={at}
                                most={MOST}
                                onOpen={setOpen}
                                onAdd={() => {
                                    setShownTabs(count + 1);
                                    setOpen(count);
                                }}
                                onMove={(to) => {
                                    const next = [...tables];
                                    next.splice(to, 0, ...next.splice(at, 1));
                                    write(next);
                                    setOpen(to);
                                }}
                                onClose={() => {
                                    write(tables.filter((_, place) => place !== at));
                                    setOpen(Math.max(0, at - 1));
                                }}
                            />
                        ),
                    }}
                />
            )}
            status={
                <>
                    <StatusNote>{summary}</StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Updates as you type')}</StatusNote>
                </>
            }
        />
    );
}
