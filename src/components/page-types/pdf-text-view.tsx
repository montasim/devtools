import { useState } from 'react';

import type { PdfText } from '@/components/page-types/pdf-read-tools';
import { PdfResultLayout } from '@/components/page-types/pdf-result-layout';
import { Button } from '@/components/ui/button';
import { CodeBlock, CodeSurface } from '@/components/ui/code';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function PdfTextView({ size, text }: { size: WorkspaceSize; text: PdfText }) {
    const [copied, setCopied] = useState(false);
    return (
        <PdfResultLayout
            size={size}
            title={text.name}
            wide
            actions={
                <Button variant="ghost" size="sm" onClick={() => setCopied(true)}>
                    {copied ? 'Copied' : 'Copy'}
                </Button>
            }
        >
            <CodeSurface>
                <CodeBlock lines={text.lines} wrap />
            </CodeSurface>
        </PdfResultLayout>
    );
}
