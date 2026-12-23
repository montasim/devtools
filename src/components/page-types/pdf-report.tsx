import { DataTable } from '@/components/ui/data-table';
import { ResultPanel, Stat, StatGrid } from '@/components/ui/figures';
import { FormField } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import type { PdfTable } from '@/tools/pdf/report';

export type PdfDetails = {
    values: Record<string, string>;
    onChange: (key: string, value: string) => void;
};

const LABELS = ['Title', 'Author', 'Subject', 'Keywords', 'Creator', 'Producer'];

export function PdfReport({ table, details }: { table?: PdfTable; details?: PdfDetails }) {
    if (details)
        return (
            <ResultPanel>
                {LABELS.map((label) => (
                    <FormField key={label} label={label}>
                        <Input
                            width="full"
                            aria-label={label}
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
            {table.rows.length ? <DataTable columns={table.columns} rows={table.rows} /> : null}
        </ResultPanel>
    );
}
