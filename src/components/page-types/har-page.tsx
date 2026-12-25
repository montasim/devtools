import { Search01Icon, Table01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useMemo, useState } from 'react';

import { HarDetails } from '@/components/page-types/har-details';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { NoMatch } from '@/components/ui/launcher';
import { DataTable } from '@/components/ui/data-table';
import { BarSpacer } from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { downloadText } from '@/lib/download';
import { csvFromRows } from '@/lib/file-formats';
import { FILE_LIMITS } from '@/lib/file-limits';
import {
    filterHar,
    HAR_COLUMNS,
    HAR_LIMIT_BYTES,
    HarError,
    harMs,
    harRow,
    parseHar,
    timingOnly,
    type Har,
} from '@/lib/har';
import { fileNameFor } from '@/lib/shown-result';
import { byteLabel } from '@/lib/text-counts';
import { useChosenFiles } from '@/stores/chosen-files';
import { DEV_REF_GUIDES } from '@/lib/dev-guides';
import { useToolValuesStore } from '@/stores/tool-values';
import { t } from '@/lib/language';

const ID = 'har-viewer';
const MOST_ROWS = 1000;
const PHONE_COLUMNS = [2, 3, 6];

type Read = { file: File; har?: Har; error?: { title: string; detail: string } };

async function readHar(file: File): Promise<Read> {
    try {
        if (file.size > HAR_LIMIT_BYTES)
            throw new HarError(
                'This file is too big',
                `It is ${byteLabel(file.size)}; the limit is 50 MB. Export a shorter recording.`,
            );
        return { file, har: parseHar(await file.text()) };
    } catch (error) {
        return {
            file,
            error:
                error instanceof HarError
                    ? { title: error.title, detail: error.message }
                    : {
                          title: 'This file can’t be read',
                          detail: 'Choose it again, or export a new HAR file.',
                      },
        };
    }
}

export function HarPage({ title = 'HAR viewer', tasks, state }: PageTypeProps) {
    const file = useOpenedFiles(ID)[0];
    const [read, setRead] = useState<Read>();
    const [chosen, setChosen] = useState<string>();
    const saved = useToolValuesStore((store) => store.tools[ID]?.query);
    const query = typeof saved === 'string' ? saved : '';
    useEffect(() => {
        if (!file) return;
        let current = true;
        void readHar(file).then((next) => current && setRead(next));
        return () => {
            current = false;
        };
    }, [file]);
    const opened = file && read?.file === file ? read : undefined;
    const har = opened?.har;
    const found = useMemo(() => filterHar(har?.entries ?? [], query), [har, query]);
    const shown = found.slice(0, MOST_ROWS);
    const at = Math.max(
        0,
        shown.findIndex(({ id }) => id === chosen),
    );
    const states: ToolStates = {
        drop: {
            icon: Table01Icon,
            title: 'Drop a HAR file',
            detail: 'Export it from the browser’s Network panel. It stays on this device.',
            action: 'Choose file',
            limit: FILE_LIMITS.json,
        },
        work: { title: 'Reading the file', steps: [{ label: 'List the requests', seconds: 1 }] },
        error: {
            title: opened?.error?.title ?? 'This file can’t be read',
            detail: opened?.error?.detail ?? 'Choose another HAR file.',
            action: 'Choose another',
            onAction: () => pickFile((files) => useChosenFiles.getState().hand(ID, files)),
        },
        warning: { title: 'Part of the list', detail: 'Filter the requests to narrow it down.' },
    };
    const name = (extension: string) => fileNameFor(file?.name ?? title, extension);
    const downloads: Record<string, (() => void) | undefined> = {
        'Timing-only HAR':
            har &&
            (() =>
                downloadText(
                    `${name('x').slice(0, -2)}-timing-only.har`,
                    JSON.stringify(timingOnly(har), null, 2),
                    'application/json',
                )),
        'Requests as CSV':
            har &&
            (() =>
                downloadText(
                    name('csv'),
                    csvFromRows([
                        ['method', 'url', 'status', 'type', 'bytes', 'start ms', 'time ms'],
                        ...found.map((entry) => [
                            entry.method,
                            entry.bare,
                            String(entry.status),
                            entry.type,
                            String(entry.sent ?? ''),
                            String(Math.round(entry.start)),
                            String(Math.round(entry.time)),
                        ]),
                    ]),
                    'text/csv',
                )),
    };
    const failed = har?.entries.filter(({ status }) => !status || status >= 400).length ?? 0;
    return (
        <ToolWorkspace
            history={[]}
            guide={DEV_REF_GUIDES['har-viewer']}
            state={
                state && state !== 'ready'
                    ? state
                    : !file
                      ? 'empty'
                      : !opened
                        ? 'work'
                        : opened.error
                          ? 'error'
                          : 'ready'
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={
                file && {
                    name: file.name,
                    detail: byteLabel(file.size),
                    icon: Table01Icon,
                    onRemove: () => setRead(undefined),
                }
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: Object.entries(downloads).map(([label, onSelect]) => ({ label, onSelect })),
            }}
            exactFormats
            idle={!har}
            sheetTitle="Settings"
            settingsFirst
            keepInspector
            optionsRight
            main={(size) =>
                !har ? null : !shown.length ? (
                    <NoMatch
                        icon={Search01Icon}
                        title={t('No requests match “{{a}}”', { a: query.trim() })}
                        detail="Try a method, a status such as 404 or part of an address."
                    />
                ) : (
                    <DataTable
                        worded
                        columns={
                            size === 'phone'
                                ? PHONE_COLUMNS.map((index) => HAR_COLUMNS[index] ?? '')
                                : HAR_COLUMNS
                        }
                        rows={shown.map((entry) => {
                            const row = harRow(entry);
                            return size === 'phone'
                                ? PHONE_COLUMNS.map((index) => row[index] ?? '')
                                : row;
                        })}
                        clip={size === 'phone' ? 0 : 2}
                        selectedRow={at}
                        onRow={(index) => setChosen(shown[index]?.id)}
                    />
                )
            }
            inspectorLabel="Settings"
            inspector={har ? <HarDetails entry={shown[at]} /> : null}
            status={
                har ? (
                    <>
                        <StatusNote>
                            {query.trim()
                                ? t('{{a}} of {{b}} requests', {
                                      a: found.length.toLocaleString('en'),
                                      b: har.entries.length.toLocaleString('en'),
                                  })
                                : `${har.entries.length.toLocaleString('en')} ${har.entries.length === 1 ? 'request' : 'requests'}`}
                        </StatusNote>
                        <StatusNote>
                            {byteLabel(har.bytes)} · {harMs(har.duration)}
                        </StatusNote>
                        {failed ? (
                            <StatusNote tone="danger">
                                {failed} {t('failed')}
                            </StatusNote>
                        ) : null}
                        <BarSpacer />
                        <StatusNote>
                            {found.length > MOST_ROWS
                                ? t('The first {{a}} are listed · filter for the rest', {
                                      a: MOST_ROWS.toLocaleString('en'),
                                  })
                                : t('Cookies, tokens and bodies are hidden')}
                        </StatusNote>
                    </>
                ) : undefined
            }
        />
    );
}
