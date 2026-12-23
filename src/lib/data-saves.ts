import { csvLine } from '@/lib/csv-table';
import { resultGrid, tableJson, type DataView } from '@/lib/data-views';
import { downloadBlob, downloadText } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import type { ToolValue } from '@/stores/tool-values';

async function savePng(name: string, svg: string) {
    const picture = new Image();
    picture.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await picture.decode();
    const canvas = document.createElement('canvas');
    canvas.width = picture.naturalWidth * 2;
    canvas.height = picture.naturalHeight * 2;
    canvas.getContext('2d')?.drawImage(picture, 0, 0, canvas.width, canvas.height);
    canvas.toBlob((blob) => blob && downloadBlob(fileNameFor(name, 'png'), blob), 'image/png');
}

export function saveView(
    id: string,
    view: DataView | undefined,
    label: string,
    name: string,
    result: string,
    values: Record<string, ToolValue | undefined>,
) {
    if (view === 'chart' && label === 'PNG') {
        void savePng(name, result);
        return true;
    }
    if (view !== 'table' && id !== 'json-to-csv') return false;
    if (label !== 'TSV' && label !== 'JSON') return false;
    if (label === 'JSON')
        downloadText(
            fileNameFor(name, 'json'),
            `${tableJson(result, String(values.outputDelimiter ?? ','))}\n`,
            'application/json',
        );
    else {
        const { columns, rows } = resultGrid(values, result);
        downloadText(
            fileNameFor(name, 'tsv'),
            `${[columns, ...rows].map((row) => csvLine(row, '\t')).join('\n')}\n`,
            'text/tab-separated-values',
        );
    }
    return true;
}
