import { ToolError } from '@/tools/define';
import * as filesTools from '@/tools/files/index';
import type { AnyTool } from '@/tools/index';
import * as meaningTools from '@/tools/text/meaning';
import { fancyTextGenerator, leetText, textArtTool } from '@/tools/text/styles';
import type { WorkerReply, WorkerJob } from '@/tools/worker-pool';

const TOOLS: Record<string, AnyTool | undefined> = Object.fromEntries(
    [
        ...Object.values(meaningTools),
        fancyTextGenerator,
        leetText,
        textArtTool,
        ...Object.values(filesTools).filter((tool) => tool.runsIn === 'worker'),
    ].map((tool) => [tool.id, tool as unknown as AnyTool]),
);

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
    };
    Promise.resolve()
        .then(() => definition.run(input, definition.options.parse(options), context))
        .then(
            (result) => reply({ job, kind: 'done', result }),
            (error: unknown) =>
                reply({
                    job,
                    kind: 'error',
                    title: error instanceof Error ? error.message : 'Something went wrong',
                    detail: error instanceof ToolError ? error.detail : '',
                }),
        );
});
