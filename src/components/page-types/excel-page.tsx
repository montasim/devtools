import { Xls01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import { ExcelDetails } from '@/components/page-types/excel-details';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { EditorColumn, EditorTab, EditorTabs } from '@/components/ui/ide';
import { ResultEmpty } from '@/components/ui/result-empty';
import { RowPager } from '@/components/ui/row-pager';
import { BarSpacer } from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { runMessage, sentenceOf, useToolRun } from '@/hooks/use-tool-run';
import { DEV_REF_GUIDES } from '@/lib/dev-guides';
import { saveSheet } from '@/lib/excel-saves';
import { FILE_LIMITS } from '@/lib/file-limits';
import { withPaths } from '@/lib/file-paths';
import { sizeText } from '@/lib/files-browse';
import { WORKBOOK_ACCEPT } from '@/lib/workbook-types';
import { useChosenFiles } from '@/stores/chosen-files';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import type { SheetPage } from '@/tools/data/excel';
import { EXCEL_FORMATS, SHEET_PAGE, type ExcelFormat } from '@/tools/data/excel-jobs';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const ID = 'excel-viewer';
const NO_VALUES: Record<string, ToolValue> = {};
const LONGEST_CELL = 200;

const shorten = (value: string) =>
    value.length > LONGEST_CELL ? `${value.slice(0, LONGEST_CELL)}…` : value;

type Place = { file?: File; sheet: number; start: number; row: number };
type Saving = { file: File; label: string; problem?: string };

export function ExcelPage({ title = 'Excel viewer', tasks, state }: PageTypeProps) {
    const files = useOpenedFiles(ID);
    const file = files[0];
    const items = useMemo(() => (file ? withPaths([file]) : undefined), [file]);
    const saved = useToolValuesStore((store) => store.tools[ID] ?? NO_VALUES);
    const [asked] = useState(() => Math.max(0, (Number(saved.sheet) || 1) - 1));
    useEffect(() => useToolValuesStore.getState().put(ID, { sheet: undefined }), []);
    const [kept, setPlace] = useState<Place>({ sheet: 0, start: 0, row: 0 });
    const [saving, setSaving] = useState<Saving>();
    const place =
        kept.file === file ? kept : { file, sheet: kept.file ? 0 : asked, start: 0, row: 0 };
    const values = useMemo(
        () => ({ ...saved, sheet: place.sheet + 1, row: place.start + 1 }),
        [saved, place.sheet, place.start],
    );
    const run = useToolRun(toolDefinition(ID), items, values);
    const last = run.previous as SheetPage | undefined;
    const page =
        run.status === 'ready'
            ? (run.result as SheetPage)
            : last?.name === file?.name && last?.size === file?.size
              ? last
              : undefined;
    const now = saving?.file === file ? saving : undefined;
    const download = (format: ExcelFormat) => {
        if (!file || !page || (now && !now.problem)) return;
        setSaving({ file, label: format });
        saveSheet(file, format, values, page.sheets[place.sheet]?.name).then(
            () => setSaving(undefined),
            (error: unknown) => setSaving({ file, label: format, problem: sentenceOf(error) }),
        );
    };
    const states: ToolStates = {
        drop: {
            icon: Xls01Icon,
            title: 'Drop an Excel file',
            detail: 'Read every sheet, row by row. It stays on this device.',
            action: 'Choose file',
            limit: FILE_LIMITS.workbook,
        },
        work: { title: 'Reading the file', steps: [{ label: 'Read the sheets', seconds: 2 }] },
        error: {
            ...runMessage(run),
            action: 'Choose another',
            onAction: () =>
                pickFile(
                    (chosen) => useChosenFiles.getState().hand(ID, chosen),
                    false,
                    WORKBOOK_ACCEPT,
                ),
        },
        warning: { title: 'Large file', detail: 'Rows are shown 500 at a time.' },
    };
    return (
        <ToolWorkspace
            guide={DEV_REF_GUIDES[ID]}
            run={run}
            state={
                state && state !== 'ready'
                    ? state
                    : !file
                      ? 'empty'
                      : run.status === 'error'
                        ? 'error'
                        : page
                          ? 'ready'
                          : 'work'
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={
                file && {
                    name: file.name,
                    detail: sizeText(file.size / 1e6),
                    icon: Xls01Icon,
                    onRemove: () => setPlace({ file, sheet: 0, start: 0, row: 0 }),
                }
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: EXCEL_FORMATS.map((label) => ({
                    label,
                    onSelect: page ? () => download(label) : undefined,
                })),
            }}
            exactFormats
            idle={!page}
            sheetTitle="Settings"
            settingsFirst
            keepInspector
            optionsRight
            main={
                !page ? null : (
                    <EditorColumn>
                        {page.sheets.length > 1 ? (
                            <EditorTabs label="Sheets">
                                {page.sheets.map(({ name, hidden }, at) => (
                                    <EditorTab
                                        key={name}
                                        active={at === page.sheet}
                                        onClick={() =>
                                            setPlace({ file, sheet: at, start: 0, row: 0 })
                                        }
                                    >
                                        {hidden ? t('{{a}} (hidden)', { a: name }) : name}
                                    </EditorTab>
                                ))}
                            </EditorTabs>
                        ) : null}
                        {page.total ? (
                            <DataTable
                                columns={['#', ...page.columns]}
                                rows={page.rows.map(({ line, cells }) => [
                                    line.toLocaleString('en'),
                                    ...cells.map(shorten),
                                ])}
                                selectedRow={place.row}
                                onRow={(row) => setPlace({ ...place, row })}
                            />
                        ) : (
                            <ResultEmpty
                                title="No rows to show"
                                hint={
                                    page.columns.length
                                        ? 'This sheet has column names but no rows under them. Check Header row.'
                                        : 'This sheet is empty.'
                                }
                            />
                        )}
                    </EditorColumn>
                )
            }
            inspectorLabel="Settings"
            inspector={page ? <ExcelDetails page={page} row={place.row} /> : null}
            status={
                page ? (
                    <>
                        {now?.problem ? (
                            <StatusNote tone="danger">{now.problem}</StatusNote>
                        ) : (
                            <StatusNote>
                                {now
                                    ? t('Writing {{a}}', { a: now.label })
                                    : run.summary.join(' · ')}
                            </StatusNote>
                        )}
                        <BarSpacer />
                        <RowPager
                            start={page.start}
                            shown={page.rows.length}
                            total={page.total}
                            page={SHEET_PAGE}
                            onGo={(start) => setPlace({ ...place, start, row: 0 })}
                        />
                    </>
                ) : undefined
            }
        />
    );
}
