import { CodeBlock, CodeSurface, CopyButton, Pane } from '@/components/ui/code';
import { HASHED_FILE, useFileDigest } from '@/hooks/use-file-digest';

export function FileDigestPane() {
    const { algorithm, digest } = useFileDigest();
    return (
        <Pane title={algorithm} titleSize="xs" actions={<CopyButton />}>
            <CodeSurface>
                <CodeBlock lines={[`${digest}  ${HASHED_FILE}`]} numbered={false} wrap />
            </CodeSurface>
        </Pane>
    );
}
