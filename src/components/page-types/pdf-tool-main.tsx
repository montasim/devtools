import type { ReactNode } from 'react';

import { ImageToolGrid } from '@/components/page-types/image-tool-grid';
import { ImageToolStage } from '@/components/page-types/image-tool-stage';
import { ImageToolText } from '@/components/page-types/image-tool-text';
import { PdfResultView } from '@/components/page-types/pdf-result-view';
import { ResultSteps } from '@/components/ui/stage-steps';
import { DocumentFrame, Pane, PaneRow } from '@/components/ui/code';
import { PdfPages } from '@/components/ui/document-preview';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { isPicture, type PdfResult } from '@/tools/pdf/report';
import { t } from '@/lib/language';

export function PdfToolMain({
    result,
    source,
    size,
    chosen,
    report,
    code,
    lead,
    actions,
    onOpen,
    onFit,
}: {
    result: PdfResult;
    source?: File;
    size: WorkspaceSize;
    chosen?: number;
    report?: ReactNode;
    code: boolean;
    lead?: ReactNode;
    actions?: ReactNode;
    onOpen: (index: number) => void;
    onFit: (percent: number) => void;
}) {
    const { files, words, html } = result;
    const beside = (answer: ReactNode) =>
        size === 'phone' || !source ? (
            answer
        ) : (
            <PaneRow>
                <Pane title={source.name} titleSize="xs">
                    <PdfPages file={source} />
                </Pane>
                {answer}
            </PaneRow>
        );
    if (report)
        return beside(
            <Pane title={result.table?.title ?? 'Details'} titleSize="xs" actions={actions}>
                {report}
            </Pane>,
        );
    if (html && !code)
        return beside(
            <Pane title={words?.name} titleSize="xs" actions={actions}>
                <DocumentFrame title={words?.name ?? 'Page'} html={html} />
            </Pane>,
        );
    if (words)
        return beside(
            html ? (
                <Pane title={words.name} titleSize="xs" actions={actions}>
                    <ImageToolText text={words} wrap />
                </Pane>
            ) : (
                <ImageToolText text={words} wrap />
            ),
        );
    const [first] = files;
    if (!first) return null;
    const pictures = files.every((file) => isPicture(file.blob));
    const shown = files.length === 1 ? first : files[chosen ?? -1];
    const made = files.map((file) => ({
        ...file,
        width: file.width ?? 1,
        height: file.height ?? 1,
    }));
    const one = made.length === 1 ? made[0] : made[chosen ?? -1];
    return (
        <Pane
            title={shown?.name ?? t('{{a}} files', { a: files.length })}
            titleSize="xs"
            lead={lead}
            actions={actions}
        >
            <ResultSteps
                at={chosen}
                total={files.length}
                noun={pictures ? 'image' : 'file'}
                onOpen={onOpen}
            >
                {!pictures ? (
                    <PdfResultView files={files} chosen={chosen} size={size} onOpen={onOpen} />
                ) : one ? (
                    <ImageToolStage picture={one} onFit={onFit} />
                ) : (
                    <ImageToolGrid files={made} size={size} onOpen={onOpen} />
                )}
            </ResultSteps>
        </Pane>
    );
}
