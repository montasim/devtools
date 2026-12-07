import { runCsvStudio, type CsvStudioOptions } from './csv-studio';
import type { CsvDataTask } from './specs';

self.onmessage = ({
    data,
}: MessageEvent<{ task: CsvDataTask; input: string; options: CsvStudioOptions }>) => {
    try {
        const result = runCsvStudio(data.task, data.input, data.options);
        self.postMessage({
            result: {
                ...result,
                rowCount: result.rows.length,
                rows: result.rows.slice(0, 500),
                duplicateCount: result.duplicates?.length ?? 0,
                duplicates: result.duplicates?.slice(0, 100),
            },
        });
    } catch (error) {
        self.postMessage({ error: (error as Error).message });
    }
};
