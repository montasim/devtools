import type { PdfText } from '@/components/page-types/pdf-read-tools';
import { PdfResultLayout, type PdfShown } from '@/components/page-types/pdf-result-layout';
import { CodeBlock, CodeSurface, CopyButton } from '@/components/ui/code';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';

export function PdfTextView({
    size,
    text,
    shown,
}: {
    size: WorkspaceSize;
    text: PdfText;
    shown?: PdfShown;
}) {
    return (
        <PdfResultLayout
            size={size}
            shown={shown}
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
