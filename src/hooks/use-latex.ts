import { useEffect, useRef, useState } from 'react';
import type { SiglumCompiler } from '@siglum/engine';

import { engineError, texError } from '@/lib/latex';

export type LatexEngine = 'pdflatex' | 'xelatex';

export type LatexState = {
    status: 'idle' | 'busy' | 'ready' | 'error';
    pdf?: Blob;
    engine?: LatexEngine;
    error?: string;
    stage?: string;
};

const WAIT_MS = 1200;
const LIMIT_MS = 180_000;
const SOURCE_LIMIT = 1_000_000;

const stageText = (stage: string, detail: string) =>
    /download|fetch|bundle|package/i.test(`${stage} ${detail}`)
        ? 'Downloading LaTeX (first time only)'
        : 'Compiling';

export function useLatex(source: string, engine: LatexEngine, files: File[]) {
    const [state, setState] = useState<LatexState>({ status: 'idle' });
    const compiler = useRef<SiglumCompiler | undefined>(undefined);
    const queue = useRef<Promise<void>>(Promise.resolve());
    const latest = useRef(0);
    const engineLog = useRef<string[]>([]);
    useEffect(() => {
        const job = ++latest.current;
        if (!source.trim()) return;
        const timer = window.setTimeout(() => {
            queue.current = queue.current.then(async () => {
                if (job !== latest.current) return;
                if (new TextEncoder().encode(source).length > SOURCE_LIMIT) {
                    setState({ status: 'error', error: 'Keep the LaTeX source under 1 MB.' });
                    return;
                }
                setState((current) => ({ ...current, status: 'busy', stage: 'Compiling' }));
                let timeout = 0;
                try {
                    const extra = Object.fromEntries(
                        await Promise.all(
                            files.map(
                                async (file) =>
                                    [file.name, new Uint8Array(await file.arrayBuffer())] as const,
                            ),
                        ),
                    );
                    if (!compiler.current) {
                        const [{ SiglumCompiler: Compiler, resolveRuntime }, worker] =
                            await Promise.all([
                                import('@siglum/engine'),
                                import('@siglum/engine/worker?url'),
                            ]);
                        const made = new Compiler({
                            ...(await resolveRuntime()),
                            workerUrl: worker.default,
                            enableDocCache: false,
                            onLog: (line: string) => {
                                if (line.startsWith('[TeX ERR]')) engineLog.current.push(line);
                            },
                            onProgress: (stage: string, detail: string) =>
                                setState((current) =>
                                    current.status === 'busy'
                                        ? { ...current, stage: stageText(stage, detail) }
                                        : current,
                                ),
                        });
                        await made.init();
                        compiler.current = made;
                    }
                    const running = compiler.current;
                    engineLog.current = [];
                    const result = await Promise.race([
                        running.compile(source, {
                            engine,
                            mainFile: 'main.tex',
                            additionalFiles: extra,
                            useCache: false,
                        }),
                        new Promise<never>((_, reject) => {
                            timeout = window.setTimeout(
                                () =>
                                    reject(
                                        new Error(
                                            'Compiling took too long. Try a smaller document or check your connection.',
                                        ),
                                    ),
                                LIMIT_MS,
                            );
                        }),
                    ]);
                    if (job !== latest.current) return;
                    setState(
                        result.success
                            ? {
                                  status: 'ready',
                                  engine,
                                  pdf: new Blob([result.pdf], { type: 'application/pdf' }),
                              }
                            : {
                                  status: 'error',
                                  error: texError(
                                      result.log,
                                      engineError(engineLog.current, result.error),
                                  ),
                              },
                    );
                } catch (cause) {
                    compiler.current?.terminate();
                    compiler.current = undefined;
                    if (job !== latest.current) return;
                    setState({
                        status: 'error',
                        error:
                            cause instanceof Error
                                ? cause.message
                                : 'The document couldn’t be compiled.',
                    });
                } finally {
                    window.clearTimeout(timeout);
                }
            });
        }, WAIT_MS);
        return () => window.clearTimeout(timer);
    }, [source, engine, files]);
    useEffect(
        () => () => {
            compiler.current?.terminate();
            compiler.current = undefined;
        },
        [],
    );
    return source.trim() ? state : { status: 'idle' as const };
}
