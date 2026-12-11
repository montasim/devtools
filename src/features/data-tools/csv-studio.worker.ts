import { csvPreview, runCsvStudio, type CsvStudioOptions } from './csv-studio';
import type { CsvDataTask } from './specs';

self.onmessage = ({
    data,
}: MessageEvent<{ task: CsvDataTask; input: string; options: CsvStudioOptions }>) => {
    try {
        self.postMessage({ result: csvPreview(runCsvStudio(data.task, data.input, data.options)) });
    } catch (error) {
        self.postMessage({ error: (error as Error).message });
    }
};
