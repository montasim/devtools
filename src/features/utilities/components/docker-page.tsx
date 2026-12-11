import { AlertCircleIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useDeferredValue, useEffect, useMemo } from 'react';

import { CodeView } from '@/features/json/components/result/code-view';
import type { TaskId } from '@/features/json/tasks/registry';
import { useHandedInput } from '@/features/library/paste-input';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import { composeToRun, runToCompose } from '../docker';
import { usePreference } from '../preferences';

type Props = { operation: Operation; task: TaskId };

/** docker run ↔ Compose: paste one, get the other, with what didn't carry over listed. */
export default function DockerPage({ operation, task }: Props) {
    const toCompose = task === 'docker-to-compose';
    const [text, setText] = usePreference(toCompose ? 'docker.run' : 'docker.compose', '');
    useHandedInput(operation.initialInput, text, setText);
    const input = useDeferredValue(text);
    const outcome = useMemo(() => {
        if (!input.trim()) return null;
        try {
            if (toCompose) {
                const r = runToCompose(input);
                return { text: r.yaml, services: r.services, notes: r.notes };
            }
            const r = composeToRun(input);
            return { text: r.commands, services: r.services, notes: r.notes };
        } catch (e) {
            return { error: (e as Error).message };
        }
    }, [input, toCompose]);
    const ok = outcome && !('error' in outcome) ? outcome : null;
    const file = toCompose ? 'compose.yaml' : 'docker-run.sh';

    const { publish } = operation;
    useEffect(() => {
        publish(
            ok
                ? {
                      cards: [
                          { label: file, text: ok.text },
                          ...ok.notes.map((n) => ({ label: 'Not carried over', text: n })),
                      ],
                      text: ok.text,
                      file,
                      title: `${file} · ${ok.services.join(', ')}`,
                  }
                : undefined,
        );
    }, [file, ok, publish]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title={toCompose ? 'docker run' : 'Compose file'}
                text={text}
                setText={setText}
                colour={toCompose ? false : 'yaml'}
                placeholder={
                    toCompose
                        ? 'One or more docker run commands, e.g.\ndocker run -d --name web -p 8080:80 \\\n  -v data:/usr/share/nginx/html nginx:1.27'
                        : 'A compose.yaml, e.g.\nservices:\n  web:\n    image: nginx:1.27\n    ports:\n      - "8080:80"'
                }
                onFileDrop={(f) => void f.text().then(setText)}
            />
            <Panel
                fill
                flush
                title={
                    operation.result?.snapshot
                        ? `Saved ${toCompose ? 'compose.yaml' : 'commands'}`
                        : toCompose
                          ? 'compose.yaml'
                          : 'docker run'
                }
                actions={
                    ok && (
                        <ResultActions
                            operation={operation}
                            copyLabel={toCompose ? 'the compose file' : 'the commands'}
                            filename={file}
                        />
                    )
                }
            >
                <Motion
                    motionKey={outcome ? ('error' in outcome ? 'error' : 'ok') : 'empty'}
                    className="ws-scroll min-h-0 flex-1 overflow-auto"
                >
                    {!outcome ? (
                        <Empty
                            task={task}
                            title={
                                toCompose
                                    ? 'The compose.yaml will appear here'
                                    : 'The docker run commands will appear here'
                            }
                        >
                            {toCompose
                                ? 'Paste docker run commands on the left, or drop a script. Each becomes a service; a flag Compose has no key for is listed, never dropped.'
                                : 'Paste a compose file on the left, or drop one. Each service becomes a docker run; what docker run can’t do (depends_on, build…) is listed.'}
                        </Empty>
                    ) : 'error' in outcome ? (
                        <div className="p-4">
                            <ToolError message={outcome.error ?? ''} />
                        </div>
                    ) : (
                        <>
                            {ok!.notes.length > 0 && (
                                <section
                                    aria-label="Not carried over"
                                    className="border-b border-slate-200 dark:border-white/10"
                                >
                                    <h3 className="bg-amber-50 px-4 py-1.5 text-xs font-semibold text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">
                                        Not carried over · {ok!.notes.length}
                                    </h3>
                                    <ul className="sec-cascade divide-y divide-slate-100 dark:divide-white/5">
                                        {ok!.notes.map((n) => (
                                            <li
                                                key={n}
                                                className="sec-row flex items-start gap-2 px-4 py-2 text-sm"
                                            >
                                                <HugeiconsIcon
                                                    icon={AlertCircleIcon}
                                                    size={15}
                                                    className="mt-0.5 shrink-0 text-amber-500"
                                                />
                                                <span className="min-w-0 break-words">{n}</span>
                                            </li>
                                        ))}
                                    </ul>
                                </section>
                            )}
                            <div className="sec-swap px-1">
                                <CodeView
                                    text={ok!.text.trimEnd()}
                                    language={toCompose ? 'yaml' : 'text'}
                                    wrap={false}
                                />
                            </div>
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
