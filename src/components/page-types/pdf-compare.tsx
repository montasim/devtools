import { Pdf01Icon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfCompareStatus } from '@/components/page-types/pdf-compare-status';
import { PdfCompareView } from '@/components/page-types/pdf-compare-view';
import { usePdfRun } from '@/components/page-types/pdf-run';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import type { HistorySeed } from '@/lib/tool-history';

const HISTORY: HistorySeed[] = [
    { label: 'Open contract-v1.pdf', kind: 'open', minutesAgo: 12 },
    { label: 'Open contract-v2.pdf', kind: 'open', minutesAgo: 11 },
    { label: 'Compare 8 pages', kind: 'run', minutesAgo: 10 },
];

export function PdfComparePage({ title = 'Compare PDFs', tasks, state }: PageTypeProps) {
    const run = usePdfRun(state ?? 'empty');
    const states: ToolStates = {
        drop: {
            icon: Pdf01Icon,
            title: 'Drop two PDFs',
            detail: 'The older version first. Both stay on this device.',
            action: 'Choose PDFs',
            onChoose: run.open,
        },
        work: {
            title: 'Comparing pages',
            steps: [
                { label: 'Read both PDFs', seconds: 1 },
                { label: 'Render the pages', seconds: 4, total: 8, unit: 'pages' },
                { label: 'Count changed pixels', seconds: 1 },
            ],
        },
        error: {
            title: 'contract-v2.pdf can’t be opened',
            detail: 'It may be damaged or need a password. Save it again and add the new copy.',
            action: 'Choose another file',
        },
        warning: {
            title: 'Different page counts',
            detail: 'Pages past the end of the shorter PDF are shown as fully changed.',
        },
    };
    return (
        <ToolWorkspace
            history={HISTORY}
            state={run.state}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: 'contract-v1.pdf + contract-v2.pdf',
                detail: '8 + 8 pages',
                icon: Pdf01Icon,
                onRemove: run.close,
            }}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [{ label: 'CSV · changed pixels per page' }],
                onClick: run.start,
            }}
            main={(size) => <PdfCompareView size={size} />}
            status={<PdfCompareStatus />}
        />
    );
}
