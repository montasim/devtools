import { Search01Icon } from '@hugeicons/core-free-icons';

import { CodeBlock, CodeSurface, CopyButton, Pane } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { DiffLines } from '@/components/ui/diff-lines';
import { NoMatch } from '@/components/ui/launcher';
import type { FilesReport } from '@/tools/files/report';

const SHOWN_ROWS = 2000;

export function FilesReportMain({
    report,
    diff,
    query,
    phone,
}: {
    report: FilesReport;
    diff?: boolean;
    query: string;
    phone: boolean;
}) {
    if (report.lines)
        return (
            <Pane title={report.paneTitle ?? report.name} titleSize="xs" actions={<CopyButton />}>
                <CodeSurface>
                    {diff ? (
                        <DiffLines lines={report.lines} numbered={false} wrap />
                    ) : (
                        <CodeBlock lines={report.lines} numbered={false} wrap />
                    )}
                </CodeSurface>
            </Pane>
        );
    const needle = query.trim().toLowerCase();
    const rows = needle
        ? report.rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(needle)))
        : report.rows;
    if (!report.rows.length)
        return (
            <NoMatch
                icon={Search01Icon}
                title={report.status[0] ?? 'Nothing found'}
                detail={report.status[1] ?? ''}
            />
        );
    if (!rows.length)
        return (
            <NoMatch
                icon={Search01Icon}
                title={`Nothing matches “${query.trim()}”`}
                detail="Try part of a name, a folder or a type."
            />
        );
    const shown = rows.slice(0, SHOWN_ROWS);
    return (
        <DataTable
            columns={phone ? report.columns.slice(0, 2) : report.columns}
            rows={phone ? shown.map((row) => row.slice(0, 2)) : shown}
            addRow={
                rows.length > SHOWN_ROWS
                    ? `${(rows.length - SHOWN_ROWS).toLocaleString('en-US')} more rows: filter to find one, or download the list`
                    : undefined
            }
        />
    );
}
