import { File01Icon } from '@hugeicons/core-free-icons';

import { FilesReportMain } from '@/components/page-types/files-report-main';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { isDiffTool } from '@/lib/diff-look';
import { downloadText } from '@/lib/download';
import { useSavedReports, type SavedReport } from '@/stores/saved-reports';
import { t } from '@/lib/language';

export function FilesSavedPage({
    id,
    saved,
    title,
    tasks,
}: PageTypeProps & { id: string; saved: SavedReport }) {
    const [detail = '', ...rest] = saved.lines;
    const close = () => useSavedReports.getState().close(id);
    return (
        <ToolWorkspace
            history={[{ label: 'Open the saved report', kind: 'open', minutesAgo: 1 }]}
            state="ready"
            title={title ?? id}
            tasks={tasks ?? [{ label: title ?? id }]}
            file={{
                name: saved.title,
                detail: detail || 'Saved report',
                icon: File01Icon,
                onRemove: close,
            }}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    {
                        label: 'Report (.txt)',
                        onSelect: () =>
                            downloadText(
                                `${saved.title.replace(/\.[^./]+$/, '') || id}-report.txt`,
                                `${[saved.title, ...saved.lines].join('\n')}\n`,
                            ),
                    },
                ],
            }}
            main={
                <FilesReportMain
                    diff={isDiffTool(id)}
                    report={{
                        name: saved.title,
                        detail,
                        columns: [],
                        rows: [],
                        status: ['Saved report', ''],
                        sections: [],
                        lines: rest.length ? rest : ['This saved report has no lines.'],
                    }}
                    query=""
                    phone={false}
                />
            }
            status={
                <>
                    <StatusNote>{t('Saved report · read-only')}</StatusNote>
                    <BarSpacer />
                    <StatusNote>
                        {t('Close it and choose the files again to run the tool')}
                    </StatusNote>
                </>
            }
        />
    );
}
