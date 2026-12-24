import { downloadBlob } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import { PARQUET_EXPORT } from '@/tools/data/parquet';
import { idleContext } from '@/tools/define';
import { runInWorker } from '@/tools/worker-pool';

export async function saveParquetRows(
    file: File,
    format: 'CSV' | 'JSON',
    progress: (done: number, total: number) => void = () => undefined,
) {
    const blob = await runInWorker(
        PARQUET_EXPORT,
        [{ file, path: file.name }],
        { format },
        { ...idleContext(), progress },
    );
    downloadBlob(
        fileNameFor(file.name.replace(/\.parquet$/i, ''), format.toLowerCase()),
        blob as Blob,
    );
}
