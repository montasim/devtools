import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { startRun } from '../code-runner';

export default function JavaScriptRunPage({ operation }: { operation: Operation }) {
    const [source, setSource] = useState(operation.initialInput ?? '');
    const [logs, setLogs] = useState<string[]>([]);
    const [result, setResult] = useState<string>();
    const [error, setError] = useState('');
    const [running, setRunning] = useState(false);
    const stop = useRef<() => void>(undefined);
    useEffect(() => () => stop.current?.(), []);

    const run = () => {
        stop.current?.();
        setLogs([]);
        setResult(undefined);
        setError('');
        setRunning(true);
        stop.current = startRun(source, {
            onLog: (line) =>
                setLogs((current) => (current.length < 500 ? [...current, line] : current)),
            onResult: (value) => {
                setResult(value ?? 'Finished.');
                setRunning(false);
            },
            onError: (message) => {
                setError(message);
                setRunning(false);
            },
        });
    };
    const output = [...logs, ...(result !== undefined ? [result] : [])].join('\n');

    return (
        <div className={SPLIT} data-enter-group>
            <TextPane
                title="JavaScript"
                text={source}
                setText={setSource}
                placeholder="Enter JavaScript. Top-level await is supported."
                action={
                    <>
                        <Button
                            size="sm"
                            variant="outline"
                            disabled={!running}
                            onClick={() => {
                                stop.current?.();
                                setRunning(false);
                                setResult('Stopped.');
                            }}
                        >
                            Stop
                        </Button>
                        <Button
                            size="sm"
                            variant="primary"
                            disabled={!source.trim() || source.length > 100_000}
                            onClick={run}
                        >
                            Run
                        </Button>
                    </>
                }
            />
            <Panel
                fill
                title="Console"
                actions={output && <CopyChip what="console output" text={output} />}
            >
                <Motion
                    motionKey={error || (output ? 'output' : running ? 'running' : 'empty')}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {error && (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    )}
                    {output ? (
                        <pre className="p-4 whitespace-pre-wrap break-all text-sm">{output}</pre>
                    ) : running ? (
                        <WorkSkeleton kind="report" label="Running JavaScript" />
                    ) : (
                        !error && (
                            <Empty task="web-run-js" title="Console output will appear here">
                                Enter JavaScript and choose Run. The runner blocks network access
                                and stops after five seconds.
                            </Empty>
                        )
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
