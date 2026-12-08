import { ImportDialog } from '@/features/json/components/import-dialog';
import {
    useDeferredValue,
    useEffect,
    useMemo,
    useState,
    type KeyboardEvent,
    type ReactNode,
} from 'react';
import { SHORTCUTS } from '@/components/layout/shortcuts';
import { useModKey } from '@/components/layout/use-mod-key';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Setting } from '@/features/design/setting';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { CodeView } from '@/features/json/components/result/code-view';
import { NoMatches } from '@/features/json/components/result/states';
import { useIncomingFile } from '@/features/library/file-handoff';
import { readUserAgent } from '@/features/network/ua';
import { EVEN_SPLIT } from '@/features/security/components/layout';
import { downloadFile } from '@/features/security/components/local-file-page';
import { ToolError } from '@/features/security/components/security-results';
import {
    Bar,
    Empty,
    Motion,
    Panel,
    SplitDownload,
    TextPane,
} from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { ValueRows, type ValueRow } from '@/features/utilities/components/kit';

import { needsWorker, runDeveloper, type DeveloperOptions, type DeveloperResult } from './engine';
import {
    fieldsFor,
    specFor,
    isReference,
    isRequestSnippet,
    type DeveloperSlug,
    type DeveloperTask,
} from './specs';

type Outcome = { result?: DeveloperResult; error?: string };
type Request = { slug: DeveloperSlug; input: string; options: DeveloperOptions };
const MIME = {
    txt: 'text/plain',
    json: 'application/json',
    sql: 'application/sql',
    sh: 'text/plain',
    js: 'text/javascript',
};
const codeLanguage = (result: DeveloperResult) =>
    result.format === 'json' || result.format === 'sql'
        ? result.format
        : result.format === 'js'
          ? 'javascript'
          : 'text';

function evaluate(request: Request): Outcome {
    try {
        return { result: runDeveloper(request.slug, request.input, request.options) };
    } catch (cause) {
        return { error: (cause as Error).message };
    }
}

function useJob(request: Request, enabled: boolean) {
    const [reply, setReply] = useState<{ request: Request; outcome: Outcome }>();
    useEffect(() => {
        if (!enabled) return;
        let worker: Worker | undefined;
        let timeout: number | undefined;
        const debounce = window.setTimeout(() => {
            const finish = (outcome: Outcome) => {
                window.clearTimeout(timeout);
                worker?.terminate();
                setReply({ request, outcome });
            };
            try {
                worker = new Worker(new URL('./developer.worker.ts', import.meta.url), {
                    type: 'module',
                });
                worker.onmessage = ({ data }: MessageEvent<Outcome>) => finish(data);
                worker.onerror = () => finish({ error: 'The background task failed.' });
                timeout = window.setTimeout(
                    () =>
                        finish({
                            error: 'This input took too long to process. Try a shorter input or simpler pattern.',
                        }),
                    2000,
                );
                worker.postMessage(request);
            } catch (cause) {
                finish({ error: (cause as Error).message });
            }
        }, 160);
        return () => {
            window.clearTimeout(debounce);
            window.clearTimeout(timeout);
            worker?.terminate();
        };
    }, [enabled, request]);
    return reply?.request === request ? reply.outcome : undefined;
}

function ResultActions({ result, slug }: { result?: DeveloperResult; slug: DeveloperSlug }) {
    if (!result || !result.output || result.rows?.length === 0) return null;
    const file = new File([result.output], slug + '.' + result.format, {
        type: MIME[result.format],
    });
    return (
        <>
            <CopyChip text={result.output} what="result" />
            <SplitDownload formats={[downloadFile(file)]} />
        </>
    );
}

function usePublish(
    result: DeveloperResult | undefined,
    operation: Operation,
    slug: DeveloperSlug,
) {
    const publish = operation.publish;
    useEffect(() => {
        if (isRequestSnippet(slug)) return;
        if (!result?.output || result.rows?.length === 0) {
            publish(undefined);
            return;
        }
        publish({
            cards: [{ label: 'Result', text: result.output }],
            text: result.output,
            shareText: result.output,
            shareOptions: {
                shareFormat:
                    result.format === 'json' ? 'json' : result.format === 'sql' ? 'sql' : 'text',
            },
            file: slug + '.' + result.format,
        });
    }, [publish, result, slug]);
}

function Workbench({ task, operation }: { task: DeveloperTask; operation: Operation }) {
    const [, slug, label, description, example] = specFor(task);
    const fields = fieldsFor(slug);
    const [input, setInput] = useState(operation.initialInput ?? '');
    const [options, setOptions] = useState<DeveloperOptions>(() =>
        Object.fromEntries(fields.map(({ key, initial }) => [key, initial])),
    );
    const [inputError, setInputError] = useState('');
    const [importOpen, setImportOpen] = useState(false);
    const deferredInput = useDeferredValue(input);
    const deferredOptions = useDeferredValue(options);
    const deferred = useMemo(
        () => ({ slug: specFor(task)[1], input: deferredInput, options: deferredOptions }),
        [task, deferredInput, deferredOptions],
    );
    const current = input === deferredInput && options === deferredOptions;
    const valid = !!deferredInput.length && deferredInput.length <= 100000;
    const background = needsWorker(deferred.slug) && valid;
    const worker = useJob(deferred, background);
    const inline = useMemo(
        () => (valid && !background ? evaluate(deferred) : undefined),
        [deferred, valid, background],
    );
    const outcome = current ? (background ? worker : inline) : undefined;
    const { result, error } = outcome ?? {};
    const working = background && (!worker || !current);
    usePublish(result, operation, slug);

    function change(text: string) {
        setInputError('');
        setInput(text);
    }
    async function read(file: File) {
        if (file.size > 400000) {
            setInputError('Choose a text file smaller than 400 KB.');
            return;
        }
        try {
            change(await file.text());
        } catch {
            setInputError('Could not open the text file.');
        }
    }
    useIncomingFile(task, (file) => void read(file));
    const basic = fields.filter((field) => field.kind !== 'multiline');
    const extra = fields.filter((field) => field.kind === 'multiline');
    const request = isRequestSnippet(slug);
    const structured = request || slug === 'conventional-commit';
    const settings = basic.length > 0 && (
        <div data-guide="developer-settings" className="flex min-w-0 flex-wrap items-center gap-2">
            {basic.map((field) => (
                <Setting
                    key={field.key}
                    field={field}
                    value={options[field.key]}
                    set={(value) => setOptions({ ...options, [field.key]: value })}
                />
            ))}
        </div>
    );
    const extraFields = extra.length > 0 && (
        <div className="grid gap-3 px-4 py-3">
            {extra.map((field) => (
                <label
                    key={field.key}
                    className="grid gap-1 text-xs text-slate-600 dark:text-slate-400"
                >
                    {field.label}
                    <textarea
                        className="min-h-16 w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs dark:border-white/10 dark:bg-zinc-900"
                        maxLength={'max' in field ? field.max : undefined}
                        value={options[field.key]}
                        onChange={(event) =>
                            setOptions({ ...options, [field.key]: event.target.value })
                        }
                    />
                </label>
            ))}
        </div>
    );
    const message = inputError || (input.length > 100000 ? 'Use up to 100,000 characters.' : error);
    return (
        <div className={EVEN_SPLIT} data-enter-group>
            <div className="flex min-h-0 min-w-0 flex-col" data-guide="developer-input">
                <ImportDialog
                    open={importOpen}
                    onOpenChange={setImportOpen}
                    stayInTool
                    title={'Import text file'}
                    into={'your input'}
                    accept="text/*,.csv,.json,.txt,.log,application/json"
                    maxBytes={400000}
                    onFiles={([file]) => {
                        void read(file);
                    }}
                />
                {structured ? (
                    <Panel title={request ? 'Request' : 'Commit message'} fill settings={settings}>
                        <label className="grid shrink-0 gap-1 border-b border-slate-200 px-4 py-3 text-xs text-slate-600 dark:border-white/10 dark:text-slate-400">
                            {request ? 'URL' : 'Subject'}
                            <Input
                                className="h-8 w-full font-mono text-xs"
                                placeholder={example}
                                value={input}
                                onChange={(event) => change(event.target.value)}
                                spellCheck={false}
                                maxLength={request ? 8192 : 500}
                            />
                        </label>
                        {extraFields}
                    </Panel>
                ) : (
                    <TextPane
                        title={
                            slug === 'github-url' || slug === 'parse' || slug === 'clean-utm'
                                ? 'URL'
                                : 'Input'
                        }
                        text={input}
                        setText={change}
                        placeholder={example}
                        onImportFile={() => setImportOpen(true)}
                        onFileDrop={(file) => void read(file)}
                    />
                )}
            </div>
            <Panel
                title="Result"
                fill
                guide="developer-result"
                settings={!structured && settings}
                actions={result ? <ResultActions result={result} slug={slug} /> : undefined}
            >
                {!structured && extraFields}
                <Motion
                    className="flex min-h-0 min-w-0 flex-1 flex-col"
                    motionKey={
                        working ? 'working' : message || result?.output.slice(0, 200) || 'empty'
                    }
                >
                    {working ? (
                        <WorkSkeleton kind="response" label={'Processing ' + label.toLowerCase()} />
                    ) : message ? (
                        <ToolError message={message} />
                    ) : result?.output === '[]' ? (
                        <NoMatches>
                            Try different input, a different pattern, or another capture group.
                        </NoMatches>
                    ) : result?.output ? (
                        <CodeView text={result.output} language={codeLanguage(result)} wrap />
                    ) : result ? (
                        <div className="p-4 text-sm text-slate-500">The result is empty.</div>
                    ) : (
                        <Empty task={task} title="The result will appear here">
                            {description}
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

function ReferencePage({ task, operation }: { task: DeveloperTask; operation: Operation }) {
    const [, slug] = specFor(task);
    const [query, setQuery] = useState(operation.initialInput ?? '');
    const result = useMemo(() => runDeveloper(slug, query, {}), [query, slug]);
    usePublish(result, operation, slug);
    return (
        <div className="flex h-full min-h-0 flex-col" data-enter-group>
            <Panel
                title="Reference"
                fill
                guide="developer-result"
                settings={
                    <div data-guide="developer-input" className="min-w-0 max-w-full">
                        <Input
                            type="search"
                            aria-label="Filter reference"
                            placeholder="Filter reference"
                            className="h-8 w-64 max-w-full"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                        />
                    </div>
                }
                actions={<ResultActions result={result} slug={slug} />}
            >
                <Motion className="flex min-h-0 flex-1 flex-col" motionKey={query}>
                    {result.rows?.length ? (
                        <ValueRows
                            rows={result.rows.map((row) => ({
                                ...row,
                                plain: slug !== 'patterns',
                            }))}
                        />
                    ) : (
                        <NoMatches>Try a shorter name or a related term.</NoMatches>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

function deviceInfo(): ValueRow[] {
    const agent = readUserAgent(navigator.userAgent);
    const rows: Record<string, string | number> = {
        Browser: [agent.browser, agent.version].filter(Boolean).join(' '),
        Engine: agent.engine,
        'Operating system': [agent.os, agent.osVersion].filter(Boolean).join(' '),
        Device: agent.device,
        'User agent': navigator.userAgent,
        Language: navigator.language,
        Platform: navigator.platform,
        'Logical processors': navigator.hardwareConcurrency,
        Display: screen.width + ' × ' + screen.height,
        'Available display': screen.availWidth + ' × ' + screen.availHeight,
        Viewport: innerWidth + ' × ' + innerHeight,
        'Pixel ratio': devicePixelRatio,
        'Color depth': screen.colorDepth + ' bits',
        'Time zone': Intl.DateTimeFormat().resolvedOptions().timeZone,
        Connection: navigator.onLine ? 'Online' : 'Offline',
        'Secure context': isSecureContext ? 'Yes' : 'No',
        'Cookies enabled': navigator.cookieEnabled ? 'Yes' : 'No',
        'Touch points': navigator.maxTouchPoints,
        'Web Workers': typeof Worker === 'function' ? 'Available' : 'Unavailable',
        WebAssembly: typeof WebAssembly === 'object' ? 'Available' : 'Unavailable',
        'Web Crypto': crypto.subtle ? 'Available' : 'Unavailable',
        'Clipboard API': navigator.clipboard ? 'Available' : 'Unavailable',
        'Camera / microphone API':
            typeof navigator.mediaDevices?.getUserMedia === 'function'
                ? 'Available'
                : 'Unavailable',
        'Preferred theme': matchMedia('(prefers-color-scheme: dark)').matches ? 'Dark' : 'Light',
        'Reduced motion': matchMedia('(prefers-reduced-motion: reduce)').matches ? 'Yes' : 'No',
    };
    return Object.entries(rows).map(([label, value]) => ({
        label,
        value: String(value),
        plain: true,
    }));
}

function OneCard({
    title,
    children,
    actions,
}: {
    title: string;
    children: ReactNode;
    actions?: ReactNode;
}) {
    return (
        <div className="flex h-full min-h-0 flex-col" data-enter-group>
            <Panel title={title} fill guide="developer-result" actions={actions}>
                {children}
            </Panel>
        </div>
    );
}

function BrowserInfo() {
    const [rows, setRows] = useState(deviceInfo);
    const output = rows.map(({ label, value }) => label + ': ' + value).join('\n');
    useEffect(() => {
        const refresh = () => setRows(deviceInfo());
        for (const event of ['resize', 'online', 'offline'])
            window.addEventListener(event, refresh);
        return () => {
            for (const event of ['resize', 'online', 'offline'])
                window.removeEventListener(event, refresh);
        };
    }, []);
    return (
        <OneCard
            title="Browser details"
            actions={<ResultActions slug="browser" result={{ output, format: 'txt' }} />}
        >
            <ValueRows narrow rows={rows} />
        </OneCard>
    );
}

function KeyboardInspector() {
    const [rows, setRows] = useState<ValueRow[]>([]);
    const mod = useModKey();
    function capture(event: KeyboardEvent) {
        if (event.key !== 'Tab') {
            event.preventDefault();
            event.stopPropagation();
        }
        setRows(
            Object.entries({
                Key: event.key === ' ' ? 'Space' : event.key,
                Code: event.code || 'Unavailable',
                Location: event.location,
                Repeat: event.repeat,
                Shift: event.shiftKey,
                Control: event.ctrlKey,
                Alt: event.altKey,
                Meta: event.metaKey,
                'Caps Lock': event.getModifierState('CapsLock'),
            }).map(([label, value]) => ({ label, value: String(value) })),
        );
    }
    const output = rows.map(({ label, value }) => label + ': ' + value).join('\n');
    return (
        <OneCard
            title="Keyboard event"
            actions={
                rows.length ? (
                    <ResultActions slug="keyboard" result={{ output, format: 'txt' }} />
                ) : undefined
            }
        >
            <div data-guide="developer-input">
                <Bar
                    actions={
                        rows.length > 0 && (
                            <Button size="sm" onClick={() => setRows([])}>
                                Clear
                            </Button>
                        )
                    }
                >
                    <Input
                        aria-label="Press a key"
                        placeholder="Focus here and press a key"
                        onKeyDown={capture}
                        spellCheck={false}
                        autoComplete="off"
                        value=""
                        readOnly
                        className="h-8 w-64 max-w-full"
                    />
                </Bar>
            </div>
            {rows.length ? (
                <ValueRows narrow rows={rows} />
            ) : (
                <div className="p-4 text-sm text-slate-500">
                    Focus the key capture field to see the key and its modifiers.
                </div>
            )}
            <div className="border-t border-slate-200 p-4 dark:border-white/10">
                <h3 className="mb-3 text-sm font-semibold">DevTools shortcuts</h3>
                <ValueRows
                    narrow
                    rows={SHORTCUTS.map(([label, keys]) => ({
                        label,
                        value: keys.map((key) => (key === 'mod' ? mod : key)).join(' '),
                    }))}
                />
            </div>
        </OneCard>
    );
}

export default function DeveloperPage({
    task,
    operation,
}: {
    task: DeveloperTask;
    operation: Operation;
}) {
    const [, slug] = specFor(task);
    if (slug === 'browser') return <BrowserInfo />;
    if (slug === 'keyboard') return <KeyboardInspector />;
    if (isReference(slug)) return <ReferencePage task={task} operation={operation} />;
    return <Workbench task={task} operation={operation} />;
}
