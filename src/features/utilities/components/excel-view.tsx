import { ChatFrame } from '@/features/ai/workspace/chat-views/data-frame';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views/types';
import { TableView } from '@/features/json/components/result/table-view';
import type { Json } from '@/features/json/engine';
import { parseCsv } from '@/features/json/engine/csv';

/** The AI Workspace chat's view of CSV → Excel: the page's preview of the sheet (the file comes with it). */
export default function ExcelChatView({
    data,
}: ChatViewProps<{ preview?: { cols: string[]; rows: Record<string, string>[] } }>) {
    if (!data.preview) return null;
    return (
        <ChatFrame>
            <TableView
                cols={data.preview.cols}
                rows={data.preview.rows}
                numbered
                note="Preview of the sheet. Download .xlsx to get the file."
            />
        </ChatFrame>
    );
}

type Sheet = { name: string; columns: string[]; output: string | Record<string, unknown>[] };

/** The AI Workspace chat's view of Excel → CSV or JSON: each sheet as a table, as the page shows it. */
export function FromExcelChatView({ data }: ChatViewProps<{ sheets: Sheet[] }>) {
    return (
        <ChatFrame>
            {data.sheets.map((sheet) => {
                const parsed = typeof sheet.output === 'string' ? parseCsv(sheet.output) : null;
                const rows =
                    typeof sheet.output === 'string'
                        ? parsed?.ok
                            ? (parsed.value as Record<string, unknown>[])
                            : []
                        : sheet.output;
                return (
                    <TableView
                        key={sheet.name}
                        cols={sheet.columns}
                        rows={rows.slice(0, 200) as Record<string, Json>[]}
                        numbered
                        note={sheet.name}
                    />
                );
            })}
        </ChatFrame>
    );
}
