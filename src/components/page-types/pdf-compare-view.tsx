import { useEffect, useState } from 'react';

import { settingOf } from '@/components/page-types/pdf-run';
import { Pane, PaneRow } from '@/components/ui/code';
import { StackedPanels } from '@/components/ui/figures';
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
}: {
    size: WorkspaceSize;
    files?: [File, File];
    total?: number;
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
    if (files) {
        const turn = (next: number) => values?.set('page', next);
        if (mode === 'Side by side') {
            const panes = files.map((file, index) => (
                <Pane key={index} title={file.name}>
                    <PdfPages file={file} page={page} onPage={turn} short={size === 'phone'} />
                </Pane>
            ));
            return size === 'phone' ? (
                <StackedPanels>{panes}</StackedPanels>
            ) : (
                <PaneRow>{panes}</PaneRow>
            );
        }
        return (
            <PdfLayers
                files={files}
                page={page}
                mode={mode === 'Difference' ? 'difference' : 'overlay'}
                opacity={mode === 'Blink' ? (showRevised ? 100 : 0) : opacity}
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
                <Canvas align="document">{sheet(revised)}</Canvas>
            </Pane>
        ));
        return size === 'phone' ? (
            <StackedPanels>{panes}</StackedPanels>
        ) : (
            <PaneRow>{panes}</PaneRow>
        );
    }
    return (
        <Canvas align="document">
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
