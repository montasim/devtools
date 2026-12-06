import { useRef, useState, type ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import type { Operation, Report } from '@/features/security/components/security-workspace';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';

interface Props {
    task: TaskId;
    operation: Operation;
    inputLabel: string;
    resultLabel: string;
    actionLabel?: string;
    placeholder: string;
    settings?: ReactNode;
    disabled?: boolean;
    accept?: string;
    run(input: string, file?: File): Report | Promise<Report>;
    render?(report: Report): ReactNode;
    allowEmpty?: boolean;
}

export default function ConversionWorkspace({
    task,
    operation,
    inputLabel,
    resultLabel,
    actionLabel = 'Convert',
    placeholder,
    settings,
    disabled,
    accept,
    run,
    render,
    allowEmpty,
}: Props) {
    const [input, setInput] = useState(operation.initialInput ?? '');
    const [file, setFile] = useState<File>();
    const chooser = useRef<HTMLInputElement>(null);
    const chooseFile = (selected?: File) => {
        if (!selected) return;
        setFile(selected);
        operation.clear();
    };

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title={inputLabel}
                text={input}
                setText={(value) => {
                    setInput(value);
                    setFile(undefined);
                    operation.clear();
                }}
                placeholder={placeholder}
                wrap
                onFileDrop={accept ? chooseFile : undefined}
                onImportFile={accept ? () => chooser.current?.click() : undefined}
                action={
                    <Button
                        size="sm"
                        variant="primary"
                        data-guide="conversion-run"
                        disabled={
                            disabled || operation.busy || (!allowEmpty && !input.trim() && !file)
                        }
                        onClick={() => operation.run(() => run(input, file))}
                    >
                        {actionLabel}
                    </Button>
                }
                settings={
                    (settings || accept) && (
                        <>
                            {settings}
                            {accept && (
                                <input
                                    hidden
                                    type="file"
                                    accept={accept === '*' ? undefined : accept}
                                    ref={chooser}
                                    onChange={(event) => {
                                        chooseFile(event.currentTarget.files?.[0]);
                                        event.currentTarget.value = '';
                                    }}
                                />
                            )}
                            {file && (
                                <>
                                    <span className="max-w-52 truncate text-xs" title={file.name}>
                                        {file.name}
                                    </span>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={() => {
                                            setFile(undefined);
                                            operation.clear();
                                        }}
                                    >
                                        Clear file
                                    </Button>
                                </>
                            )}
                        </>
                    )
                }
            />
            <Panel
                fill
                title={resultLabel}
                actions={
                    operation.result && (
                        <ResultActions
                            operation={operation}
                            copyLabel={resultLabel}
                            filename={operation.result.file}
                        />
                    )
                }
            >
                <Motion
                    motionKey={
                        operation.busy ? 'working' : operation.error || operation.text || 'empty'
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {operation.busy ? (
                        <WorkSkeleton kind="report" label={actionLabel} />
                    ) : operation.error ? (
                        <div className="p-4">
                            <ToolError message={operation.error} />
                        </div>
                    ) : operation.result ? (
                        (render?.(operation.result) ?? (
                            <div className="sec-cascade">
                                {operation.result.cards.map(({ label, text }) => (
                                    <section key={label} className="border-b px-4 py-3">
                                        <h3 className="text-xs font-medium">{label}</h3>
                                        <pre className="mt-2 whitespace-pre-wrap break-all text-sm">
                                            {text}
                                        </pre>
                                    </section>
                                ))}
                            </div>
                        ))
                    ) : (
                        <Empty task={task} title={resultLabel + ' will appear here'}>
                            {placeholder} and select {actionLabel}.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}
