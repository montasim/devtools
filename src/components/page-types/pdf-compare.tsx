import { useEffect, useState } from 'react';
import { Pdf01Icon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfCompareStatus } from '@/components/page-types/pdf-compare-status';
import { PdfCompareView } from '@/components/page-types/pdf-compare-view';
import { usePdfRun } from '@/components/page-types/pdf-run';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Canvas } from '@/components/ui/workspace';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { usePdfDocuments } from '@/hooks/use-pdf-document';
import { FILE_LIMITS } from '@/lib/file-limits';
import { downloadText } from '@/lib/download';
import { comparePdfPages, pdfMessage, type PdfDocument } from '@/lib/pdf-view';
import { COMPARE_PAGES } from '@/lib/pdf-compare';
import { bytesText } from '@/lib/recording';
import type { HistorySeed } from '@/lib/tool-history';
import { useChosenFiles } from '@/stores/chosen-files';

const HISTORY: HistorySeed[] = [
    { label: 'Open contract-v1.pdf', kind: 'open', minutesAgo: 12 },
    { label: 'Open contract-v2.pdf', kind: 'open', minutesAgo: 11 },
    { label: 'Compare 8 pages', kind: 'run', minutesAgo: 10 },
];

const TOOL = 'compare-pdfs';

function useShares(first?: PdfDocument, second?: PdfDocument) {
    const [found, setFound] = useState<{
        first: PdfDocument;
        second: PdfDocument;
        shares: number[];
    }>();
    useEffect(() => {
        if (!first || !second) return;
        let current = true;
        void comparePdfPages(first, second).then(
            (shares) => current && setFound({ first, second, shares }),
            () => undefined,
        );
        return () => {
            current = false;
        };
    }, [first, second]);
    return found && found.first === first && found.second === second ? found.shares : undefined;
}

export function PdfComparePage({ title = 'Compare PDFs', tasks, state }: PageTypeProps) {
    const run = usePdfRun(state ?? 'empty');
    const opened = useOpenedFiles(TOOL);
    const docs = usePdfDocuments(opened);
    const [first, second] = docs.map((one) => one?.doc);
    const broken = docs.find((one) => one?.error)?.error;
    const shares = useShares(first, second);
    const pair: [File, File] | undefined =
        opened[0] && opened[1] ? [opened[0], opened[1]] : undefined;
    const total = first && second ? Math.max(first.numPages, second.numPages) : undefined;
    const openFiles = (files: File[]) => {
        useChosenFiles.getState().choose(TOOL, files);
        run.open();
    };
    const choose = () =>
        new Promise<boolean>((resolve) =>
            pickFile((files) => {
                openFiles(files);
                resolve(true);
            }, true),
        );
    const chooseSide = (index: number, selected: File) => {
        const current = useChosenFiles.getState().files[TOOL] ?? [];
        const slot = index === 1 && !current[0] ? 0 : index;
        const next =
            slot === 0
                ? current[1]
                    ? [selected, current[1]]
                    : [selected]
                : current[0]
                  ? [current[0], selected]
                  : [selected];
        useChosenFiles.getState().choose(TOOL, next);
        run.open();
    };
    const states: ToolStates = {
        drop: {
            icon: Pdf01Icon,
            title: 'Drop two PDFs',
            detail: 'The older version first. Both stay on this device.',
            action: 'Choose PDFs',
            limit: FILE_LIMITS.pdfs,
            onChoose: choose,
            onUrl: (file) => openFiles([file]),
        },
        work: {
            title: 'Comparing pages',
            steps: [
                { label: 'Read both PDFs', seconds: 1 },
                { label: 'Render the pages', seconds: 4, total: 8, unit: 'pages' },
                { label: 'Count changed pixels', seconds: 1 },
            ],
        },
        error: broken
            ? { ...pdfMessage(broken), action: 'Choose other PDFs', onAction: choose }
            : opened.length === 1
              ? {
                    title: 'Choose two PDFs',
                    detail: 'Pick the older and the newer version together, so their pages can be compared.',
                    action: 'Choose PDFs',
                    onAction: choose,
                }
              : {
                    title: 'contract-v2.pdf can’t be opened',
                    detail: 'It may be damaged or need a password. Save it again and add the new copy.',
                    action: 'Choose another file',
                },
        warning: {
            title: 'Different page counts',
            detail: 'Pages past the end of the shorter PDF are shown as fully changed.',
        },
    };
    const shown = broken ? 'error' : opened.length && run.state === 'empty' ? 'ready' : run.state;
    const downloadComparison = () => {
        const values =
            shares ??
            Array.from(
                { length: total ?? COMPARE_PAGES.length },
                (_, index) => COMPARE_PAGES[index]?.changed ?? 0,
            );
        downloadText(
            'pdf-comparison.csv',
            ['page,changed_pixels', ...values.map((value, index) => `${index + 1},${value}`)].join(
                '\n',
            ),
            'text/csv',
        );
    };
    return (
        <ToolWorkspace
            history={HISTORY}
            guide={{
                steps: [
                    'Choose both PDFs together, or add them one at a time with the older version first.',
                    'Side by side shows the real pages of both files. Scroll either one, or use the arrows and page box under a page, and the other follows.',
                    'Overlay, Blink and Difference lay the two versions of one page over each other. Pick the page in Page of N.',
                    'The status bar shows how much of this page changed and how many pages changed.',
                    'Choose Download from the task bar to save the comparison CSV.',
                ],
            }}
            fitPercent={75}
            statusSplit
            state={shown}
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={
                opened.length
                    ? {
                          name: opened.map((file) => file.name).join(' + '),
                          detail: [
                              total ? `${first?.numPages} + ${second?.numPages} pages` : '',
                              bytesText(opened.reduce((sum, file) => sum + file.size, 0)),
                          ]
                              .filter(Boolean)
                              .join(' · '),
                          icon: Pdf01Icon,
                          onRemove: run.close,
                      }
                    : {
                          name: 'contract-v1.pdf + contract-v2.pdf',
                          detail: '8 + 8 pages',
                          icon: Pdf01Icon,
                          onRemove: run.close,
                      }
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                disabled: !pair,
                items: [{ label: 'CSV · changed pixels per page', onSelect: downloadComparison }],
            }}
            main={(size) =>
                broken ? (
                    <Canvas>{null}</Canvas>
                ) : (
                    <PdfCompareView
                        size={size}
                        files={opened.length ? [opened[0], opened[1]] : undefined}
                        total={total}
                        onChoose={chooseSide}
                    />
                )
            }
            status={
                <PdfCompareStatus
                    shares={pair ? shares : undefined}
                    total={pair ? (total ?? 1) : undefined}
                    waitingForSecond={opened.length === 1}
                />
            }
        />
    );
}
