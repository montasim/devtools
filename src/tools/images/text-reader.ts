import type { Page } from 'tesseract.js';

import { ToolError, type RunContext } from '@/tools/define';
import { noteRun } from '@/lib/model-runs';
import { markModelUsed } from '@/lib/model-storage';
import { READER_MODEL } from '@/tools/images/model-needs';
import { READER_LANGUAGES } from '@/tools/images/reader-languages';

export type TextReader = {
    read: (picture: Blob, places?: boolean) => Promise<Page>;
    close: () => void;
};

export async function openReader(
    languages: string[],
    context: Pick<RunContext, 'signal' | 'tool'>,
    progress?: (share: number) => void,
): Promise<TextReader> {
    const [{ createWorker }, worker, core] = await Promise.all([
        import('tesseract.js'),
        import('tesseract.js/dist/worker.min.js?url'),
        import('tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'),
    ]);
    context.signal.throwIfAborted();
    let failed: (error: Error) => void = () => undefined;
    const failure = new Promise<never>((_, reject) => (failed = reject));
    failure.catch(() => undefined);
    const full = (path: string) => new URL(path, location.href).href;
    const codes = languages.map((name) => READER_LANGUAGES[name] ?? 'eng');
    const starting = createWorker([...new Set(codes)], 1, {
        workerPath: full(worker.default),
        corePath: full(core.default),
        workerBlobURL: false,
        logger: (message) => progress?.(message.progress),
        errorHandler: (error: unknown) =>
            failed(
                new ToolError(
                    'The text reader could not start',
                    `Check the connection and try again. ${String(error)}`,
                ),
            ),
    });
    const reader = await Promise.race([starting, failure]);
    markModelUsed(READER_MODEL);
    const stop = () => {
        failed(new DOMException('Cancelled', 'AbortError'));
        void reader.terminate();
    };
    context.signal.addEventListener('abort', stop, { once: true });
    return {
        read: async (picture, places = false) => {
            const started = performance.now();
            const { data } = await Promise.race([
                reader.recognize(picture, {}, { text: true, blocks: places }),
                failure,
            ]);
            void noteRun({
                model: READER_MODEL,
                place: context.tool ?? 'Other tools',
                ms: performance.now() - started,
            });
            return data;
        },
        close: () => {
            context.signal.removeEventListener('abort', stop);
            void reader.terminate();
        },
    };
}
