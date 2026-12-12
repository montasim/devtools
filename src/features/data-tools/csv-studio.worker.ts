import { csvPreview, profileColumns, runCsvStudio, type CsvStudioOptions } from './csv-studio';
import type { CsvDataTask } from './specs';

self.onmessage = ({
    data,
}: MessageEvent<{ task: CsvDataTask; input: string; options: CsvStudioOptions }>) => {
    try {
        const result = runCsvStudio(data.task, data.input, data.options);
        self.postMessage({
            result: {
                ...csvPreview(result),
                // CSV studio shows how many duplicates there are before Remove duplicates is on
                ...(data.task === 'csv-studio' &&
                    !data.options.deduplicate && {
                        duplicateCount:
                            result.rows.length -
                            new Set(result.rows.map((row) => JSON.stringify(row))).size,
                    }),
                // CSV studio's inspector: every column's profile over all rows, not only those shown
                columns:
                    data.task === 'csv-studio'
                        ? profileColumns(result.headers, result.rows, data.options.missingMarkers)
                        : undefined,
            },
        });
    } catch (error) {
        self.postMessage({ error: (error as Error).message });
    }
};
