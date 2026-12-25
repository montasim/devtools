import { useEffect, useState } from 'react';

import { settingOf } from '@/components/page-types/pdf-run';
import { Pane, PaneRow, Placeholder } from '@/components/ui/code';
import { StackedPanels } from '@/components/ui/figures';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import { Text } from '@/components/ui/typography';
import { PdfLayers, PdfPages } from '@/components/ui/document-preview';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { comparePage } from '@/lib/pdf-compare';
import { t } from '@/lib/language';

export function PdfCompareView({
    size,
    files,
    total,
    onChoose,
}: {
    size: WorkspaceSize;
    files: [File | undefined, File | undefined];
    total?: number;
    onChoose?: (index: number, file: File) => void;
}) {
    const values = useToolValues();
    const page = comparePage(settingOf(values, 'page'), total ?? 1);
    const mode = String(settingOf(values, 'mode') ?? 'Side by side');
    const opacity = Number(settingOf(values, 'opacity') ?? 50);
    const [showRevised, setShowRevised] = useState(true);
    useEffect(() => {
        if (mode !== 'Blink') return;
        const timer = setInterval(() => setShowRevised((current) => !current), 700);
        return () => clearInterval(timer);
    }, [mode]);
    const canCompare = Boolean(files[0] && files[1]);
    if (!canCompare || mode === 'Side by side') {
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
                            {t('Choose the')} {index === 0 ? 'older' : 'newer'}{' '}
                            {t('PDF to compare')}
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
    const [first, second] = files;
    if (!first || !second) return null;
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
