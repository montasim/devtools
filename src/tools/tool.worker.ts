import { ToolError } from '@/tools/define';
import { TOOLS } from '@/tools/index';
import type { WorkerReply, WorkerJob } from '@/tools/worker-pool';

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
