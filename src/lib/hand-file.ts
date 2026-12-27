import { atMostTables, keepTables } from '@/lib/combined-tables';
import { isPrivateKey } from '@/lib/private-key';
import { handSecrets } from '@/lib/share-secrets';
import { readTextFile, textFileProblem } from '@/lib/text-import';
import { openWorkbook, opensWorkbooks, sheetSpot, tablesIn } from '@/lib/open-workbook';
import { isWorkbook } from '@/lib/workbook-types';
import { useChosenFiles } from '@/stores/chosen-files';
import { useOpenSheets } from '@/stores/open-sheets';
import { useToolValuesStore } from '@/stores/tool-values';

const DATE_TOOLS = ['timestamp-converter', 'unix-timestamp'];
const COMPARE = 'compare-tables';
const COMBINE = 'combine-tables';
const SIDES = [
    ['a', 'Original'],
    ['b', 'Changed'],
] as const;

async function handTables(toolId: string, files: File[]) {
    const { fillTool } = await import('@/lib/fill-tool');
    if (toolId === COMBINE) {
        const tables = (await Promise.all(files.map((file) => tablesIn(toolId, file)))).flat();
        atMostTables(tables.length);
        handSecrets(toolId, keepTables(tables));
        return;
    }
    const textIn = (file: File, pane?: string) =>
        isWorkbook(file.name)
            ? openWorkbook(toolId, sheetSpot(toolId, pane), file)
            : readTextFile(file);
    if (toolId !== COMPARE) {
        const [file] = files;
        if (file) fillTool(toolId, await textIn(file), {});
        return;
    }
    const sides = await Promise.all(
        SIDES.flatMap(([key, pane], at) => {
            const file = files[at];
            return file ? [textIn(file, pane).then((text) => [key, text] as const)] : [];
        }),
    );
    const held = sides.filter(([, text]) => isPrivateKey(text));
    fillTool(toolId, '', Object.fromEntries(sides));
    if (held.length) handSecrets(toolId, Object.fromEntries(held));
}

export async function handFiles(toolId: string, files: File[]) {
    const [file] = files;
    if (!file) return;
    const isMany = toolId === COMBINE || toolId === COMPARE;
    if (isMany || (opensWorkbooks(toolId) && isWorkbook(file.name))) {
        useOpenSheets.getState().fail(undefined);
        return handTables(toolId, files).catch((error: unknown) =>
            useOpenSheets.getState().fail({
                toolId,
                message: error instanceof Error ? error.message : String(error),
            }),
        );
    }
    const [{ fillTool }, { toolDefinition }] = await Promise.all([
        import('@/lib/fill-tool'),
        import('@/tools'),
    ]);
    const dated = DATE_TOOLS.includes(toolId);
    if ((dated || toolDefinition(toolId)?.input === 'text') && !textFileProblem(file)) {
        const text = await readTextFile(file).catch(() => undefined);
        if (dated && text) return fillTool(toolId, '', { value: text.trim(), unit: 'Auto' });
        if (text && isPrivateKey(text)) {
            useToolValuesStore.getState().set(toolId, 'text', '');
            return handSecrets(toolId, { text });
        }
        if (text !== undefined) return fillTool(toolId, text, {});
    }
    useChosenFiles.getState().hand(toolId, files);
}
