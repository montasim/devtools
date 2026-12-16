import { useState } from 'react';

import { permissionReport, type PdfReport } from '@/components/page-types/pdf-read-tools';
import { PdfResultLayout } from '@/components/page-types/pdf-result-layout';
import { settingOf } from '@/components/page-types/pdf-run';
import { DataTable } from '@/components/ui/data-table';
import { ResultPanel, Stat, StatGrid } from '@/components/ui/figures';
import { FormField } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import { Text } from '@/components/ui/typography';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function PdfReportView({ size, report: base }: { size: WorkspaceSize; report: PdfReport }) {
    const values = useToolValues();
    const report = base.permissions
        ? { ...base, ...permissionReport(base.permissions, (key) => settingOf(values, key)) }
        : base;
    const [checked, setChecked] = useState(() => report.rows.map(() => true));
    const writing = report.editable && settingOf(values, 'metadataAction') === 'Write';
    const count = checked.filter(Boolean).length;
    return (
        <PdfResultLayout size={size} title={report.title}>
            <ResultPanel>
                <StatGrid>
                    {report.stats.map(([label, value]) => (
                        <Stat key={label} label={label} value={value} />
                    ))}
                </StatGrid>
                {writing ? (
                    report.rows
                        .filter(([field]) => report.editable?.includes(field ?? ''))
                        .map(([field, value]) => (
                            <FormField key={field} label={field}>
                                <Input aria-label={field} defaultValue={value} width="full" />
                            </FormField>
                        ))
                ) : (
                    <DataTable
                        columns={report.columns}
                        rows={report.rows}
                        checked={report.pick ? checked : undefined}
                        onCheck={report.pick ? setChecked : undefined}
                    />
                )}
                {report.pick ? (
                    <Text size="xs" tone="muted">
                        {count} of {report.rows.length} will be {report.pick}
                    </Text>
                ) : null}
            </ResultPanel>
        </PdfResultLayout>
    );
}
