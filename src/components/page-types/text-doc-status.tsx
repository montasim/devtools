import type { TextDocTool } from '@/components/page-types/text-doc-tools';
import { StatusNote } from '@/components/ui/code';
import { useTextDoc } from '@/hooks/use-text-doc';

export function TextDocStatus({ own }: { own?: TextDocTool }) {
    const tool = useTextDoc(own);
    return <StatusNote>{tool?.status ?? '24 words · 2 headings'}</StatusNote>;
}
