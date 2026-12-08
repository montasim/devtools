import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { ToolError } from '@/features/security/components/security-results';
import type { Operation } from '@/features/security/components/security-workspace';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

import { startRun } from '../code-runner';

const MAX_SOURCE_LENGTH = 100_000;

export default function JavaScriptRunPage({ operation }: { operation: Operation }) {
    const [source, setSource] = useState(operation.initialInput ?? '');
    const [lastRun, setLastRun] = useState<string>();
    const [logs, setLogs] = useState<string[]>([]);
    const [result, setResult] = useState<string>();
    const [error, setError] = useState('');
    const [running, setRunning] = useState(false);
    const stop = useRef<() => void>(undefined);
    useEffect(() => () => stop.current?.(), []);

    const run = () => {
        stop.current?.();
        setLastRun(source);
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
    const hasSource = !!source.trim();
    const oversize = source.length > MAX_SOURCE_LENGTH;
    const current = source === lastRun;
    const output = current ? [...logs, ...(result !== undefined ? [result] : [])].join('\n') : '';
    const currentError = current ? error : '';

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
                            className="btn-accent"
                            disabled={!hasSource || oversize}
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
                    motionKey={
                        currentError ||
                        (output ? 'output' : running ? 'running' : source ? 'ready' : 'empty')
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {currentError && (
                        <div className="p-4">
                            <ToolError message={currentError} />
                        </div>
                    )}
                    {output ? (
                        <pre className="p-4 whitespace-pre-wrap break-all text-sm">{output}</pre>
                    ) : running && current ? (
                        <WorkSkeleton kind="report" label="Running JavaScript" />
                    ) : (
                        !currentError && (
                            <Empty
                                task="web-run-js"
                                title={
                                    oversize
                                        ? 'Shorten your script'
                                        : hasSource
                                          ? 'Ready to run'
                                          : 'Add JavaScript'
                                }
                            >
                                {oversize
                                    ? 'Scripts can contain up to 100,000 characters.'
                                    : hasSource
                                      ? 'Select Run above the editor to see console output for this script.'
                                      : 'Enter a script in the editor, then select Run.'}
                            </Empty>
                        )
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
