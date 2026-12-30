import { useEffect, useState } from 'react';
import { Pdf01Icon } from '@hugeicons/core-free-icons';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { PdfCompareStatus } from '@/components/page-types/pdf-compare-status';
import { PdfCompareView } from '@/components/page-types/pdf-compare-view';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Canvas } from '@/components/ui/workspace';
import { pickFile } from '@/hooks/use-tool-shortcuts';
import { useDroppedFiles } from '@/hooks/use-dropped-files';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { usePdfDocuments } from '@/hooks/use-pdf-document';
import { FILE_LIMITS } from '@/lib/file-limits';
import { downloadText } from '@/lib/download';
import { comparePdfPages, pdfMessage, type PdfDocument } from '@/lib/pdf-view';
import { bytesText } from '@/lib/recording';
import { useChosenFiles } from '@/stores/chosen-files';

const TOOL = 'compare-pdfs';

function useShares(first?: PdfDocument, second?: PdfDocument) {
    const [found, setFound] = useState<{
        first: PdfDocument;
        second: PdfDocument;
        shares?: number[];
    }>();
    useEffect(() => {
        if (!first || !second) return;
        let current = true;
        void comparePdfPages(first, second).then(
            (shares) => current && setFound({ first, second, shares }),
            () => current && setFound({ first, second }),
        );
        return () => {
            current = false;
        };
    }, [first, second]);
    const known = found && found.first === first && found.second === second;
    return {
        shares: known ? found.shares : undefined,
        comparing: Boolean(first && second) && !known,
    };
}

export function PdfComparePage({ title = 'Compare PDFs', tasks, state }: PageTypeProps) {
    const opened = useOpenedFiles(TOOL);
    const docs = usePdfDocuments(opened);
    const [first, second] = docs.map((one) => one?.doc);
    const broken = docs.find((one) => one?.error)?.error;
    const { shares, comparing } = useShares(first, second);
    const pair: [File, File] | undefined =
        opened[0] && opened[1] ? [opened[0], opened[1]] : undefined;
    const total = first && second ? Math.max(first.numPages, second.numPages) : undefined;
    const openFiles = (files: File[]) => {
        useChosenFiles.getState().choose(TOOL, files);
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
    };
    const states: ToolStates = {
        drop: {
            icon: Pdf01Icon,
            title: 'Drop two PDFs',
            detail: 'The older version first. Both stay on this device.',
            action: 'Choose PDFs',
            limit: FILE_LIMITS.pdfs,
            onChoose: choose,
            onFiles: openFiles,
            onUrl: (file) => openFiles([file]),
        },
        work: {
            title: 'Comparing pages',
            steps: [{ label: 'Comparing pages', seconds: 4 }],
        },
        error: broken
            ? { ...pdfMessage(broken), action: 'Choose other PDFs', onAction: choose }
            : {
                  title: 'Choose two PDFs',
                  detail: 'Pick the older and the newer version together, so their pages can be compared.',
                  action: 'Choose PDFs',
                  onAction: choose,
              },
        warning: {
            title: 'Different page counts',
            detail: 'Pages past the end of the shorter PDF are shown as fully changed.',
        },
    };
    const shown =
        state && state !== 'ready' ? state : broken ? 'error' : opened.length ? 'ready' : 'empty';
    useDroppedFiles(shown !== 'empty', (files) => openFiles([...opened, ...files].slice(-2)));
    const downloadComparison = () => {
        if (!shares) return;
        downloadText(
            'pdf-comparison.csv',
            ['page,changed_pixels', ...shares.map((value, index) => `${index + 1},${value}`)].join(
                '\n',
            ),
            'text/csv',
        );
    };
    return (
        <ToolWorkspace
            busyWith={comparing ? 'Comparing pages' : undefined}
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
                          onRemove: () => undefined,
                      }
                    : undefined
            }
            mainAction={{
                label: 'Download',
                disabled: !shares,
                items: [{ label: 'CSV · changed pixels per page', onSelect: downloadComparison }],
            }}
            main={(size) =>
                broken ? (
                    <Canvas>{null}</Canvas>
                ) : (
                    <PdfCompareView
                        size={size}
                        files={[opened[0], opened[1]]}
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
