import { CodeBlock, CodeSurface, CopyButton, Pane, Placeholder } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import type { FilesReport } from '@/tools/files/report';

const SHOWN_ROWS = 2000;

export function FilesReportMain({
    report,
    query,
    phone,
}: {
    report: FilesReport;
    query: string;
    phone: boolean;
}) {
    if (report.lines)
        return (
            <Pane title={report.paneTitle ?? report.name} titleSize="xs" actions={<CopyButton />}>
                <CodeSurface>
                    <CodeBlock lines={report.lines} numbered={false} wrap />
                </CodeSurface>
            </Pane>
        );
    const needle = query.trim().toLowerCase();
    const rows = needle
        ? report.rows.filter((row) => row.some((cell) => cell.toLowerCase().includes(needle)))
        : report.rows;
    if (!report.rows.length)
        return (
            <Placeholder tone="centered">{report.status.filter(Boolean).join(' · ')}</Placeholder>
        );
    if (!rows.length)
        return (
            <Placeholder tone="centered">
                Nothing matches “{query.trim()}”. Try part of a name, a folder or a type.
            </Placeholder>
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
