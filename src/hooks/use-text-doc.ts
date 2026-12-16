import { settingOf } from '@/components/page-types/pdf-run';
import { latexDocument, type TextDocTool } from '@/components/page-types/text-doc-tools';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';

export function useTextDoc(own: TextDocTool | undefined) {
    const identity = useToolIdentity();
    const values = useToolValues();
    return own && identity?.id === 'latex-compile'
        ? latexDocument(own, (key) => settingOf(values, key))
        : own;
}
