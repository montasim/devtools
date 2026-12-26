import { useEffect, useState } from 'react';

import { DatabasePanel, tableTitle } from '@/components/page-types/database-panel';
import { DatabaseReplaceDialog } from '@/components/page-types/database-replace-dialog';
import { cellShown, DatabaseResult } from '@/components/page-types/database-result';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextXformMain } from '@/components/page-types/text-xform-main';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { CodeSurface, StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { ResultEmpty } from '@/components/ui/result-empty';
import { RowPager } from '@/components/ui/row-pager';
import { BarSpacer, OwnText } from '@/components/ui/workspace';
import { useLeaveGuard } from '@/hooks/use-leave-guard';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useOwnValues } from '@/hooks/use-own-values';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { DATABASE_LIMIT, readDatabaseFile } from '@/lib/database-files';
import { DEV_LIVE_PAGES } from '@/lib/dev-guides';
import { downloadBlob, downloadText } from '@/lib/download';
import { saveAsExcel } from '@/lib/excel-saves';
import { t } from '@/lib/language';
import { fileNameFor } from '@/lib/shown-result';
import { sentenceOf } from '@/hooks/use-tool-run';
import { useChosenFiles } from '@/stores/chosen-files';
import { useDatabaseStore } from '@/stores/database';
import { useToolValuesStore } from '@/stores/tool-values';
import {
    importScript,
    resultText,
    ROWS_SHOWN,
    takenNames,
    type Cell,
    type EngineName,
    type TableInfo,
} from '@/tools/data/database';

const ID = 'database-studio';
const MOST_IN_EDITOR = 500_000;
const ACCEPT =
    '.db,.db3,.sqlite,.sqlite3,.sql,.csv,.tsv,.json,.xlsx,.xlsm,.xlsb,.xls,.ods,.numbers';
const STATES: ToolStates = {
    work: { title: 'Running', steps: [{ label: 'Run the SQL', seconds: 1 }] },
    error: { title: 'The database stopped', detail: 'Run the SQL again.' },
    warning: { title: 'Large result', detail: 'Rows are shown 500 at a time.' },
};

const item = (label: string, onSelect?: () => void) => ({ label, onSelect, waiting: !onSelect });

type Browsed = { engine: EngineName; title: string; start: number; rows?: Cell[][] };

export function DatabasePage({ title = 'Database studio', tasks, state }: PageTypeProps) {
    const values = useOwnValues(ID);
    const store = useToolValuesStore((state) => state.set);
    const shownEngine: EngineName = values.engine === 'PostgreSQL' ? 'PostgreSQL' : 'SQLite';
    const engine = shownEngine;
    const sql = typeof values.text === 'string' ? values.text : '';
    const database = useDatabaseStore();
    const side = database.sides[engine];
    const [browsed, setBrowsed] = useState<Browsed>();
    const [place, setPlace] = useState<{ engine: EngineName; list: number; start: number }>();
    const [jump, setJump] = useState<{ line: number; at: number }>();
    const [pasted, setPasted] = useState(false);
    const [replace, setReplace] = useState<{ answer: (isYes: boolean) => void }>();
    useLeaveGuard(database.sides.SQLite.isUnsaved || database.sides.PostgreSQL.isUnsaved);

    const setup = DEV_LIVE_PAGES[ID];
    const picked = side.tables.find(
        (table) => browsed?.engine === engine && tableTitle(table) === browsed.title,
    );
    const lists = side.result?.statements.filter(({ columns }) => columns.length) ?? [];
    const at = place?.engine === engine ? place : { list: Math.max(0, lists.length - 1), start: 0 };
    const list = lists[at.list];

    const run = async (text = sql, engine = shownEngine) => {
        if (!text.trim()) return;
        setBrowsed(undefined);
        setJump(undefined);
        const result = await database.run(engine, text);
        const found = result?.statements.filter(({ columns }) => columns.length).length ?? 0;
        setPlace({ engine, list: Math.max(0, found - 1), start: 0 });
    };
    const browse = async (table: TableInfo, start = 0, from = engine) => {
        const now = { engine: from, title: tableTitle(table), start };
        const isSame = (was?: Browsed) => was?.engine === from && was.title === now.title;
        setBrowsed((was) => (isSame(was) ? { ...was, ...now } : now));
        const rows = await database.rows(from, table, start);
        setBrowsed((was) => (isSame(was) && was?.start === start ? rows && { ...now, rows } : was));
    };
    const mayReplace = async (target: EngineName) => {
        const { isUnsaved, tables } = useDatabaseStore.getState().sides[target];
        if (!isUnsaved || !tables.length) return true;
        const isYes = await new Promise<boolean>((answer) => setReplace({ answer }));
        setReplace(undefined);
        return isYes;
    };
    const take = async (files: File[]) => {
        let target = engine;
        const failed = new Set<string>();
        database.fail(engine, '');
        const openOne = async (file: File) => {
            const read = await readDatabaseFile(file);
            if (useDatabaseStore.getState().sides[target].busy)
                throw new Error(
                    'The database is still working. Wait, or press Stop, then try again.',
                );
            if (read.kind === 'database') {
                if (!(await mayReplace('SQLite'))) return;
                target = 'SQLite';
                store(ID, 'engine', target);
                setBrowsed(undefined);
                const isOpen = await database.open(read.bytes);
                const [first] = useDatabaseStore.getState().sides.SQLite.tables;
                if (isOpen && first) await browse(first, 0, target);
            } else if (read.kind === 'sql') {
                if (read.text.length > MOST_IN_EDITOR) await run(read.text, target);
                else store(ID, 'text', read.text);
            } else {
                const known = useDatabaseStore.getState().sides[target].tables;
                const made = importScript(target, read.tables, takenNames(known));
                const result = await database.run(target, made.script, true);
                if (!result) return;
                const [first] = made.names;
                const table = useDatabaseStore
                    .getState()
                    .sides[target].tables.find(({ name }) => name === first);
                if (table) await browse(table, 0, target);
            }
        };
        for (const file of files) {
            try {
                await openOne(file);
                const { problem } = useDatabaseStore.getState().sides[target];
                if (problem) failed.add(problem);
            } catch (error) {
                failed.add(sentenceOf(error));
            }
        }
        if (!failed.size) return;
        const [first = ''] = failed;
        setBrowsed(undefined);
        database.fail(
            target,
            failed.size === 1 ? first : [...failed].map((one) => t(one)).join(' '),
        );
    };
    const handed = useOpenedFiles(ID);
    useEffect(() => {
        if (!handed.length || replace) return;
        const timer = setTimeout(() => {
            useChosenFiles.getState().choose(ID, []);
            void take(handed);
        });
        return () => clearTimeout(timer);
    });
    useEffect(() => {
        const handle = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' || !(event.ctrlKey || event.metaKey) || event.repeat) return;
            if (replace) return;
            event.preventDefault();
            event.stopPropagation();
            void run();
        };
        window.addEventListener('keydown', handle, true);
        return () => window.removeEventListener('keydown', handle, true);
    });

    const shownList = picked
        ? browsed?.rows && {
              columns: picked.columns.map(({ name }) => name),
              rows: browsed.rows,
          }
        : list;
    const name = picked ? tableTitle(picked) : title;
    const saveList = (format: 'CSV' | 'JSON' | 'Excel') =>
        shownList?.rows.length
            ? async () => {
                  const rows = picked
                      ? await database.rows(engine, picked, 0, true)
                      : shownList.rows;
                  if (!rows) return;
                  const saved = { ...shownList, rows };
                  if (format === 'Excel') await saveAsExcel(name, resultText(saved, 'CSV'), ',');
                  else
                      downloadText(
                          fileNameFor(name, format.toLowerCase()),
                          resultText(saved, format),
                      );
              }
            : undefined;
    const saveAll = (type: 'file' | 'script') =>
        side.tables.length && !side.busy
            ? async () => {
                  const answer = await database.save(engine, type);
                  if (answer?.bytes)
                      downloadBlob(
                          fileNameFor(title, 'db'),
                          new Blob([new Uint8Array(answer.bytes)]),
                      );
                  if (answer?.text) downloadText(fileNameFor(title, 'sql'), answer.text);
              }
            : undefined;
    const total = picked ? picked.rows : (list?.rows.length ?? 0);
    const start = picked ? (browsed?.start ?? 0) : at.start;
    const isCut = !picked && list && (list.total ?? Infinity) > list.rows.length;
    const summary = side.busy
        ? side.busy
        : side.problem || side.result?.problem
          ? 'The SQL has a mistake'
          : shownList
            ? isCut
                ? t('The first {{a}} rows', { a: total.toLocaleString('en') })
                : t(total === 1 ? '{{a}} row' : '{{a}} rows', { a: total.toLocaleString('en') })
            : setup.hint;
    const hasWork = Boolean(side.result || side.problem || side.note || picked);
    return (
        <>
            <ToolWorkspace
                exactFormats
                guide={setup.guide}
                state={state ?? 'ready'}
                states={STATES}
                title={title}
                tasks={tasks ?? [{ label: title }]}
                idle={!sql.trim() && !side.tables.length}
                mainAction={{
                    label: 'Download',
                    menuLabel: 'Download options',
                    items: [
                        item('Rows as CSV', saveList('CSV')),
                        item('Rows as JSON', saveList('JSON')),
                        item('Rows as Excel', saveList('Excel')),
                        ...(engine === 'SQLite' ? [item('Database (.db)', saveAll('file'))] : []),
                        item('Database (.sql)', saveAll('script')),
                    ],
                }}
                main={(size) => (
                    <TextXformMain
                        size={size}
                        resultTitle={picked ? <OwnText>{name}</OwnText> : undefined}
                        tool={{
                            input: [],
                            result: hasWork ? ['shown'] : [],
                            resultTitle: setup.resultTitle,
                            summary,
                            loads: side.busy ?? setup.work,
                        }}
                        skeleton={side.busy || (picked && !browsed?.rows) ? 12 : undefined}
                        view={
                            side.busy || (picked && !browsed?.rows)
                                ? undefined
                                : {
                                      copy: shownList ? resultText(shownList, 'CSV') : '',
                                      shown: picked ? (
                                          browsed?.rows?.length ? (
                                              <DataTable
                                                  columns={[
                                                      '#',
                                                      ...picked.columns.map(({ name }) => name),
                                                  ]}
                                                  rows={browsed.rows.map((row, at) => [
                                                      (start + at + 1).toLocaleString('en'),
                                                      ...row.map(cellShown),
                                                  ])}
                                              />
                                          ) : (
                                              <CodeSurface>
                                                  <ResultEmpty
                                                      title="No rows"
                                                      hint="This table is empty"
                                                  />
                                              </CodeSurface>
                                          )
                                      ) : (
                                          <DatabaseResult
                                              side={side}
                                              lists={lists}
                                              chosen={at.list}
                                              start={at.start}
                                              onChoose={(list) =>
                                                  setPlace({ engine, list, start: 0 })
                                              }
                                              onLine={(line) =>
                                                  setJump({
                                                      line: line - 1,
                                                      at: (jump?.at ?? 0) + 1,
                                                  })
                                              }
                                          />
                                      ),
                                  }
                        }
                        fallback={{
                            input: [],
                            result: [],
                            resultTitle: setup.resultTitle,
                            summary,
                        }}
                        pasted={pasted}
                        onPaste={() => setPasted(true)}
                        editor={{
                            value: sql,
                            onChange: (text) => store(ID, 'text', text),
                            waiting: setup.waiting,
                            label: 'SQL',
                            what: 'SQL',
                            limit: DATABASE_LIMIT,
                            filled: Boolean(sql.trim()) || hasWork || Boolean(side.busy),
                            jumpTo: jump,
                            onFiles: take,
                        }}
                    />
                )}
                inspectorLabel="Settings"
                sheetTitle="Settings"
                settingsFirst
                keepInspector
                optionsRight
                inspector={
                    <DatabasePanel
                        side={side}
                        picked={picked}
                        canRun={Boolean(sql.trim())}
                        onRun={() => void run()}
                        onStop={() => void database.stop(engine)}
                        onPick={(table) => void browse(table)}
                        onOpen={() => pickFile((files) => void take(files), true, ACCEPT)}
                        onNew={() =>
                            void mayReplace(engine).then((isYes) => {
                                if (!isYes) return;
                                setBrowsed(undefined);
                                database.clear(engine);
                            })
                        }
                    />
                }
                status={
                    <>
                        <StatusNote
                            tone={
                                !side.busy && (side.problem || side.result?.problem)
                                    ? 'danger'
                                    : undefined
                            }
                        >
                            {summary}
                        </StatusNote>
                        <BarSpacer />
                        {shownList && total > ROWS_SHOWN ? (
                            <RowPager
                                start={start}
                                shown={Math.min(ROWS_SHOWN, total - start)}
                                total={total}
                                page={ROWS_SHOWN}
                                onGo={(next) =>
                                    picked
                                        ? void browse(picked, next)
                                        : setPlace({ engine, list: at.list, start: next })
                                }
                            />
                        ) : (
                            <StatusNote>{t('Runs when you press Run or Ctrl+Enter')}</StatusNote>
                        )}
                    </>
                }
            />
            {replace ? (
                <DatabaseReplaceDialog
                    onClose={() => replace.answer(false)}
                    onReplace={() => replace.answer(true)}
                />
            ) : null}
        </>
    );
}
