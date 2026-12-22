import { useEffect, useState } from 'react';

import { settingOf } from '@/components/page-types/pdf-run';
import { Pane, PaneRow, Placeholder } from '@/components/ui/code';
import { StackedPanels } from '@/components/ui/figures';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import {
    DocumentPage,
    DocumentTitle,
    MarkedArea,
    PageLayers,
    TextLines,
} from '@/components/ui/pages';
import { Text } from '@/components/ui/typography';
import { PdfLayers, PdfPages } from '@/components/ui/document-preview';
import { Canvas } from '@/components/ui/workspace';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { COMPARE_PAGES, comparePage } from '@/lib/pdf-compare';

export function PdfCompareView({
    size,
    files,
    total,
    onChoose,
}: {
    size: WorkspaceSize;
    files?: [File | undefined, File | undefined];
    total?: number;
    onChoose?: (index: number, file: File) => void;
}) {
    const values = useToolValues();
    const page = comparePage(settingOf(values, 'page'), total);
    const mode = String(settingOf(values, 'mode') ?? 'Side by side');
    const opacity = Number(settingOf(values, 'opacity') ?? 50);
    const [showRevised, setShowRevised] = useState(true);
    useEffect(() => {
        if (mode !== 'Blink') return;
        const timer = setInterval(() => setShowRevised((current) => !current), 700);
        return () => clearInterval(timer);
    }, [mode]);
    const canCompare = Boolean(files?.[0] && files[1]);
    if (files && (!canCompare || mode === 'Side by side')) {
        const turn = (next: number) => values?.set('page', next);
        const panes = files.map((file, index) => (
            <Pane
                key={index}
                title={file?.name ?? (index === 0 ? 'Older PDF' : 'Newer PDF')}
                actions={
                    onChoose ? (
                        <FileImportMenu
                            accept="application/pdf"
                            onFiles={(selected) => {
                                const file = selected[0];
                                if (file) onChoose(index, file);
                            }}
                        />
                    ) : null
                }
            >
                {file ? (
                    <PdfPages
                        file={file}
                        page={page}
                        onPage={turn}
                        short={size === 'phone'}
                        surface="card"
                    />
                ) : (
                    <Placeholder tone="centered">
                        <Text size="sm" tone="muted">
                            Choose the {index === 0 ? 'older' : 'newer'} PDF to compare
                        </Text>
                    </Placeholder>
                )}
            </Pane>
        ));
        return size === 'phone' ? (
            <StackedPanels>{panes}</StackedPanels>
        ) : (
            <PaneRow divider="edge">{panes}</PaneRow>
        );
    }
    if (files && files[0] && files[1] && canCompare) {
        const first = files[0];
        const second = files[1];
        return (
            <PdfLayers
                files={[first, second]}
                page={page}
                mode={mode === 'Difference' ? 'difference' : 'overlay'}
                opacity={mode === 'Blink' ? (showRevised ? 100 : 0) : opacity}
                surface="card"
            />
        );
    }
    const { heading, changed } = COMPARE_PAGES[page - 1] ?? { heading: '', changed: 0 };
    const pageSize = size === 'desktop' ? 'tablet' : 'phone';
    const sheet = (revised: boolean) => (
        <DocumentPage size={pageSize}>
            <DocumentTitle>{heading}</DocumentTitle>
            <TextLines count={5} />
            {revised && changed ? <MarkedArea /> : <TextLines count={1} />}
            <TextLines count={6} />
            {revised && changed > 2 ? <MarkedArea /> : null}
            <TextLines count={5} />
        </DocumentPage>
    );
    if (mode === 'Side by side') {
        const panes = [false, true].map((revised) => (
            <Pane key={String(revised)} title={revised ? 'contract-v2.pdf' : 'contract-v1.pdf'}>
                <Canvas align="document" surface="card">
                    {sheet(revised)}
                </Canvas>
            </Pane>
        ));
        return size === 'phone' ? (
            <StackedPanels>{panes}</StackedPanels>
        ) : (
            <PaneRow divider="edge">{panes}</PaneRow>
        );
    }
    return (
        <Canvas align="document" surface="card">
            {mode === 'Overlay' ? (
                <PageLayers base={sheet(false)} top={sheet(true)} opacity={opacity} />
            ) : mode === 'Blink' ? (
                sheet(showRevised)
            ) : (
                <DocumentPage size={pageSize}>
                    <DocumentTitle>{heading}</DocumentTitle>
                    {changed ? (
                        <MarkedArea />
                    ) : (
                        <Text size="sm" tone="muted">
                            No changed pixels on this page
                        </Text>
                    )}
                </DocumentPage>
            )}
        </Canvas>
    );
}
