import type { PdfText } from '@/components/page-types/pdf-read-tools';
import { PdfResultLayout } from '@/components/page-types/pdf-result-layout';
import { CodeBlock, CodeSurface, CopyButton } from '@/components/ui/code';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function PdfTextView({ size, text }: { size: WorkspaceSize; text: PdfText }) {
    return (
        <PdfResultLayout
            size={size}
            title={text.name}
            wide
            actions={<CopyButton text={text.lines.join('\n')} />}
        >
            <CodeSurface>
                <CodeBlock lines={text.lines} wrap />
            </CodeSurface>
        </PdfResultLayout>
    );
}
