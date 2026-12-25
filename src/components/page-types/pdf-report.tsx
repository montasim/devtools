import { DataTable } from '@/components/ui/data-table';
import { ResultPanel, Stat, StatGrid } from '@/components/ui/figures';
import { FormField } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import type { PdfTable } from '@/tools/pdf/report';

export type PdfDetails = {
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
};

const EXAMPLES = {
    Title: 'Quarterly report',
    Author: 'Alex Morgan',
    Subject: 'What it is about',
    Keywords: 'report, sales, 2026',
    Creator: 'The app that wrote it',
    Producer: 'The app that made the PDF',
};

export function PdfReport({ table, details }: { table?: PdfTable; details?: PdfDetails }) {
    if (details)
        return (
            <ResultPanel>
                {Object.entries(EXAMPLES).map(([label, example]) => (
                    <FormField key={label} label={label}>
                        <Input
                            width="full"
                            aria-label={label}
                            placeholder={example}
                            value={details.values[label.toLowerCase()] ?? ''}
                            onChange={(event) =>
                                details.onChange(label.toLowerCase(), event.target.value)
                            }
                        />
                    </FormField>
                ))}
            </ResultPanel>
        );
    if (!table) return null;
    return (
        <ResultPanel>
            {table.stats.length ? (
                <StatGrid>
                    {table.stats.map(([label, value]) => (
                        <Stat key={label} label={label} value={value} />
                    ))}
                </StatGrid>
            ) : null}
            {table.rows.length ? (
                <DataTable worded columns={table.columns} rows={table.rows} />
            ) : null}
        </ResultPanel>
    );
}
