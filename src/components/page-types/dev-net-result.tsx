import type { ReactNode } from 'react';

import { Badge } from '@/components/ui/badge';
import { CopyButton, Pane, PaneToolbar, StatusNote } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import { ResultEmpty } from '@/components/ui/result-empty';
import { LinesSkeleton } from '@/components/ui/skeleton';
import { BarSpacer } from '@/components/ui/workspace';
import { reportText, type NetReport } from '@/tools/dev-net/report';
import { t } from '@/lib/language';

export function DevNetResult({
    report,
    working,
    empty,
    changed,
    actions,
}: {
    report?: NetReport;
    working?: boolean;
    empty: { title: string; hint: string };
    changed?: string;
    actions: ReactNode;
}) {
    return (
        <Pane>
            <PaneToolbar>
                {report ? (
                    <>
                        <Badge tone={report.tone}>{report.verdict}</Badge>
                        <StatusNote>{changed ?? t(report.note)}</StatusNote>
                    </>
                ) : (
                    <StatusNote>{working ? t('Working') : t('Nothing checked yet')}</StatusNote>
                )}
                <BarSpacer />
                {report ? <CopyButton get={() => reportText(report)} /> : null}
                {actions}
            </PaneToolbar>
            {report?.rows.length ? (
                <DataTable worded columns={report.columns} rows={report.rows} wrap />
            ) : working ? (
                <LinesSkeleton />
            ) : report ? (
                <ResultEmpty title={report.verdict} hint={report.note} />
            ) : (
                <ResultEmpty title={empty.title} hint={empty.hint} />
            )}
        </Pane>
    );
}
