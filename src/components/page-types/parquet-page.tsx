import { DatabaseIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ParquetDetails } from '@/components/page-types/parquet-details';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { Placeholder, StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { BarSpacer } from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { problemOf, runMessage, useToolRun } from '@/hooks/use-tool-run';
import { ArrowLeft01Icon, ArrowRight01Icon } from '@/lib/arrow-icons';
import { DEV_REF_GUIDES } from '@/lib/dev-guides';
import { FILE_LIMITS } from '@/lib/file-limits';
import { withPaths } from '@/lib/file-paths';
import { saveParquetRows } from '@/lib/parquet-saves';
import { byteLabel } from '@/lib/text-counts';
import { useChosenFiles } from '@/stores/chosen-files';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { PARQUET_PAGE, type ParquetPage } from '@/tools/data/parquet';
import { toolDefinition } from '@/tools/index';
import { t } from '@/lib/language';

const ID = 'parquet-viewer';
const NO_VALUES: Record<string, ToolValue> = {};
const LONGEST_CELL = 200;

const shorten = (value: string) =>
    value.length > LONGEST_CELL ? `${value.slice(0, LONGEST_CELL)}…` : value;

type Saving = { file: File; label: string; share: number; problem?: string };

export function ParquetPageView({ title = 'Parquet viewer', tasks, state }: PageTypeProps) {
    const files = useOpenedFiles(ID);
    const file = files[0];
    const items = useMemo(() => (file ? withPaths([file]) : undefined), [file]);
    const saved = useToolValuesStore((store) => store.tools[ID] ?? NO_VALUES);
    const set = useToolValuesStore((store) => store.set);
    const run = useToolRun(toolDefinition(ID), items, saved);
    const [picked, setPicked] = useState({ start: 0, row: 0 });
    const [saving, setSaving] = useState<Saving>();
    const last = run.previous as ParquetPage | undefined;
    const page =
        run.status === 'ready'
            ? (run.result as ParquetPage)
            : last?.name === file?.name && last?.size === file?.size
              ? last
              : undefined;
    const row = page && picked.start === page.start ? picked.row : 0;
    const end = page ? page.start + page.rows.length : 0;
    const total = page?.info.rows ?? 0;
    const now = saving?.file === file ? saving : undefined;
    const go = (start: number) => set(ID, 'row', start + 1);
    const download = (format: 'CSV' | 'JSON') => {
        if (!file || (now && !now.problem)) return;
        const step = (next: Omit<Saving, 'file' | 'label'>) =>
            setSaving({ file, label: format, ...next });
        step({ share: 0 });
        saveParquetRows(file, format, (done, all) => step({ share: done / all })).then(
            () => setSaving(undefined),
            (error: unknown) => step({ share: 0, problem: problemOf(error).title }),
        );
    };
    const states: ToolStates = {
        drop: {
            icon: DatabaseIcon,
            title: 'Drop a Parquet file',
            detail: 'See its columns, types and rows. It stays on this device.',
            action: 'Choose file',
            limit: FILE_LIMITS.parquet,
        },
        work: { title: 'Reading the file', steps: [{ label: 'Read the rows', seconds: 1 }] },
        error: {
            ...runMessage(run),
            action: 'Choose another',
            onAction: () => pickFile((chosen) => useChosenFiles.getState().hand(ID, chosen)),
        },
        warning: { title: 'Large file', detail: 'Rows are read 500 at a time.' },
    };
    return (
        <ToolWorkspace
            history={[]}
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
                    detail: byteLabel(file.size),
                    icon: DatabaseIcon,
                    onRemove: () => go(0),
                }
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (['CSV', 'JSON'] as const).map((label) => ({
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
                !page ? null : !page.info.columns.length || !total ? (
                    <Placeholder tone="centered">
                        {t('This file has columns but no rows.')}
                    </Placeholder>
                ) : (
                    <DataTable
                        columns={['#', ...page.info.columns.map(({ name }) => name)]}
                        rows={page.rows.map((cells, at) => [
                            (page.start + at + 1).toLocaleString('en'),
                            ...cells.map(shorten),
                        ])}
                        selectedRow={row}
                        onRow={(index) => setPicked({ start: page.start, row: index })}
                    />
                )
            }
            inspectorLabel="Settings"
            inspector={page ? <ParquetDetails page={page} row={row} /> : null}
            status={
                page ? (
                    <>
                        {now?.problem ? (
                            <StatusNote tone="danger">{now.problem}</StatusNote>
                        ) : (
                            <StatusNote>
                                {now
                                    ? t('Writing every row as {{a}} · {{b}}%', {
                                          a: now.label,
                                          b: Math.round(now.share * 100),
                                      })
                                    : run.summary.join(' · ')}
                            </StatusNote>
                        )}
                        <BarSpacer />
                        {total > PARQUET_PAGE ? (
                            <>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={page.start === 0}
                                    onClick={() => go(Math.max(0, page.start - PARQUET_PAGE))}
                                >
                                    <HugeiconsIcon icon={ArrowLeft01Icon} />
                                    {t('Previous')}
                                </Button>
                                <StatusNote>
                                    {`${(page.start + 1).toLocaleString('en')}–${end.toLocaleString('en')} of ${total.toLocaleString('en')}`}
                                </StatusNote>
                                <Button
                                    size="sm"
                                    variant="ghost"
                                    disabled={end >= total}
                                    onClick={() => go(end)}
                                >
                                    {t('Next')}
                                    <HugeiconsIcon icon={ArrowRight01Icon} />
                                </Button>
                            </>
                        ) : null}
                    </>
                ) : undefined
            }
        />
    );
}
