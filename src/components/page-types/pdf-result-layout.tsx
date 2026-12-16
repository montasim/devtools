import type { ReactNode } from 'react';

import { Pane, PaneRow } from '@/components/ui/code';
import { StackedPanels } from '@/components/ui/figures';
import { DocumentPage, DocumentTitle, TextLines } from '@/components/ui/pages';
import { Canvas } from '@/components/ui/workspace';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function PdfResultLayout({
    size,
    title,
    actions,
    wide,
    children,
}: {
    size: WorkspaceSize;
    title: string;
    actions?: ReactNode;
    wide?: boolean;
    children: ReactNode;
}) {
    const page = (
        <Canvas align="document">
            <DocumentPage size={size === 'desktop' ? 'tablet' : 'phone'}>
                <DocumentTitle>Service agreement</DocumentTitle>
                <TextLines count={5} />
                <TextLines count={6} />
                <TextLines count={5} />
            </DocumentPage>
        </Canvas>
    );
    const result = (
        <Pane
            title={title}
            titleSize="xs"
            actions={actions}
            width={wide || size === 'phone' ? 'fill' : 'form-lg'}
        >
            {children}
        </Pane>
    );
    if (size === 'phone')
        return (
            <StackedPanels>
                {page}
                {result}
            </StackedPanels>
        );
    return (
        <PaneRow>
            <Pane>{page}</Pane>
            {result}
        </PaneRow>
    );
}
