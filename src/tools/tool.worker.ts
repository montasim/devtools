import type { PathFile } from '@/lib/file-paths';
import { ToolError } from '@/tools/define';
import { ENGINES } from '@/tools/images/engine';
import { FACES_JOB, imageJob, reading } from '@/tools/images/options';
import * as filesTools from '@/tools/files/index';
import { MEDIA_TOOL_IDS, mediaJob, SOUND_JOB, SPEECH_JOB } from '@/tools/media/index';
import type { SoundFormat } from '@/tools/media/open';
import { PDF_WORKER_IDS, pdfJob } from '@/tools/pdf/jobs';
import type { AnyTool } from '@/tools/index';
import * as meaningTools from '@/tools/text/meaning';
import { fancyTextGenerator, leetText, textArtTool } from '@/tools/text/styles';
import type { WorkerReply, WorkerJob } from '@/tools/worker-pool';

type WorkerTool = Pick<AnyTool, 'run'> & { options: { parse: (values: unknown) => unknown } };

const IMAGE_JOBS = Object.entries(ENGINES).map(([id, engine]): [string, WorkerTool] => [
    imageJob(id),
    {
        options: { parse: (values) => values },
        run: (input, values, context) =>
            engine(input as File[], reading(values as Record<string, unknown>), context),
    },
]);

const PDF_JOBS = PDF_WORKER_IDS.map((id): [string, WorkerTool] => [
    pdfJob(id),
    {
        options: { parse: (values) => values },
        run: async (input, values, context) => {
            const { PDF_ENGINES } = await import('@/tools/pdf/worker-engines');
            const engine = PDF_ENGINES[id];
            if (!engine) throw new ToolError('Unknown tool', id);
            return engine(input as File[], reading(values as Record<string, unknown>), context);
        },
    },
]);

const MEDIA_JOBS = MEDIA_TOOL_IDS.map((id): [string, WorkerTool] => [
    mediaJob(id),
    {
        options: { parse: (values) => values },
        run: async (input, values, context) => {
            const [{ AUDIO_ENGINES }, { VIDEO_ENGINES }] = await Promise.all([
                import('@/tools/media/audio'),
                import('@/tools/media/video'),
            ]);
            const engine = AUDIO_ENGINES[id] ?? VIDEO_ENGINES[id];
            if (!engine) throw new ToolError('Unknown tool', id);
            return engine(input as File[], reading(values as Record<string, unknown>), context);
        },
    },
]);

const lazyJob = (
    id: string,
    load: () => Promise<Pick<WorkerTool, 'run'>>,
): [string, WorkerTool] => [
    id,
    {
        options: { parse: (values) => values },
        run: async (input, values, context) => (await load()).run(input, values as never, context),
    },
];

const passwordHashJob = lazyJob(
    'password-hash-generator',
    async () => (await import('@/tools/security/password-hash')).passwordHash as unknown as AnyTool,
);

const PARQUET_JOBS = [
    lazyJob(
        'csv-to-parquet',
        async () => (await import('@/tools/data/parquet')).csvToParquet as unknown as AnyTool,
    ),
    lazyJob(
        'parquet-viewer',
        async () => (await import('@/tools/data/parquet')).parquetViewer as unknown as AnyTool,
    ),
    lazyJob('parquet-viewer:export', async () => ({
        run: async (input, values, context) => {
            const [{ parquetFile, parquetSource }, { exportParquet, openParquet }] =
                await Promise.all([import('@/tools/data/parquet'), import('@/lib/parquet-read')]);
            const file = await openParquet(parquetSource(parquetFile(input as PathFile[])));
            const { format } = values as { format: 'CSV' | 'JSON' };
            return exportParquet(file, format, context.progress);
        },
    })),
];

const TABLE_JOBS = [
    lazyJob(
        'combine-tables',
        async () => (await import('@/tools/data/combine')).combineTables as unknown as AnyTool,
    ),
    lazyJob(
        'compare-tables',
        async () =>
            (await import('@/tools/data/compare-tables')).compareTablesTool as unknown as AnyTool,
    ),
    lazyJob(
        'pivot-table',
        async () => (await import('@/tools/data/pivot')).pivotTable as unknown as AnyTool,
    ),
    lazyJob(
        'excel-viewer',
        async () => (await import('@/tools/data/excel')).excelViewer as unknown as AnyTool,
    ),
    lazyJob('excel-viewer:save', async () => ({
        run: async (input, values) =>
            (await import('@/tools/data/excel')).saveSheet(input as PathFile[], values as never),
    })),
    lazyJob('sheets:read', async () => ({
        run: async (input) => {
            const { file, mark } = input as { file: File; mark: string };
            return (await import('@/tools/data/excel')).readSheetTexts(file, mark);
        },
    })),
    lazyJob('sheets:write', async () => ({
        run: async (input) => (await import('@/tools/data/excel')).writeSheet(input as never),
    })),
];

const facesJob = lazyJob(FACES_JOB, async () => ({
    run: async (input) => (await import('@/tools/images/face-engine')).readFaces(input as File),
}));

const saveSound: WorkerTool = {
    options: { parse: (values) => values },
    run: async (input, values, context) => {
        const { decodeSound, encodeSound } = await import('@/tools/media/open');
        const [wav] = input as Blob[];
        if (!wav) throw new ToolError('Nothing to save', 'Make the sound first.');
        const { format } = values as { format: SoundFormat };
        const quiet = { ...context, progress: () => undefined };
        return encodeSound(await decodeSound(wav, quiet), format, context);
    },
};

const speechSound: WorkerTool = {
    options: { parse: (values) => values },
    run: async (input, _values, context) => {
        const [{ decodeSound }, { atRate, mono }] = await Promise.all([
            import('@/tools/media/open'),
            import('@/tools/media/pcm'),
        ]);
        const [file] = input as File[];
        if (!file) throw new ToolError('Add a recording', 'Choose the recording to use.');
        return atRate(mono(await decodeSound(file, context)), 16_000).channels[0];
    },
};

const TOOLS: Record<string, WorkerTool | undefined> = Object.fromEntries([
    ...IMAGE_JOBS,
    ...PDF_JOBS,
    ...MEDIA_JOBS,
    passwordHashJob,
    facesJob,
    ...PARQUET_JOBS,
    ...TABLE_JOBS,
    [SOUND_JOB, saveSound],
    [SPEECH_JOB, speechSound],
    ...[
        ...Object.values(meaningTools),
        fancyTextGenerator,
        leetText,
        textArtTool,
        ...Object.values(filesTools).filter((tool) => tool.runsIn === 'worker'),
    ].map((tool): [string, WorkerTool] => [tool.id, tool as unknown as WorkerTool]),
]);

const reply = (message: WorkerReply) => postMessage(message);

addEventListener('message', (event: MessageEvent<WorkerJob>) => {
    const { job, tool, input, options } = event.data;
    const definition = TOOLS[tool];
    if (!definition) {
        reply({ job, kind: 'error', title: 'Unknown tool', detail: tool });
        return;
    }
    const context = {
        signal: new AbortController().signal,
        progress: (done: number, total: number) => reply({ job, kind: 'progress', done, total }),
        stage: (label: string) => reply({ job, kind: 'stage', label }),
    };
    Promise.resolve()
        .then(() =>
            definition.run(
                input,
                definition.options.parse(options) as Record<string, unknown>,
                context,
            ),
        )
        .then(
            (result) => reply({ job, kind: 'done', result }),
            (error: unknown) =>
                reply({
                    job,
                    kind: 'error',
                    title: error instanceof Error ? error.message : 'Something went wrong',
                    detail: error instanceof ToolError ? error.detail : '',
                    ...(error instanceof ToolError && error.help ? { help: error.help } : {}),
                }),
        );
});
