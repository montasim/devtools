import { LatexPage } from '@/components/page-types/latex-page';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { TextDocumentPage } from '@/components/page-types/text-document';
import { useToolIdentity } from '@/hooks/use-tool-identity';

export function TextDocPage(props: PageTypeProps) {
    const identity = useToolIdentity();
    return identity?.id === 'latex-editor' ? (
        <LatexPage {...props} />
    ) : (
        <TextDocumentPage {...props} />
    );
}
