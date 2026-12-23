import { readTextFile, textFileProblem } from '@/lib/text-import';
import { useChosenFiles } from '@/stores/chosen-files';

export async function handFile(toolId: string, file: File) {
    const [{ fillTool }, { toolDefinition }] = await Promise.all([
        import('@/lib/fill-tool'),
        import('@/tools'),
    ]);
    if (toolDefinition(toolId)?.input === 'text' && !textFileProblem(file)) {
        const text = await readTextFile(file).catch(() => undefined);
        if (text !== undefined) return fillTool(toolId, text, {});
    }
    useChosenFiles.getState().hand(toolId, [file]);
}
