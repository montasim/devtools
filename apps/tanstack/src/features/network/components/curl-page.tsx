import { PlayIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useServerFn } from '@tanstack/react-start';
import { useDeferredValue, useEffect, useMemo, useState } from 'react';

import { Button } from '@/components/ui/button';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { highlight } from '@/features/json/engine';
import type { TaskId } from '@/features/json/tasks/registry';
import { ResultActions, ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { usePreference } from '@/features/utilities/preferences';
import { Chips } from '@/features/utilities/components/kit';
import { cn } from '@/lib/utils';

import { type CurlRequest, type Language, LANGUAGES, parseCurl, toCode } from '../curl';
import { sendRequest } from '../network.functions';
import { type ResponseData, ResponseView } from './response-view';

const SAMPLE = `curl -X POST 'https://httpbin.org/post?source=devtools' \\
  -H 'Content-Type: application/json' \\
  -H 'Accept: application/json' \\
  --data-raw '{"name":"Ada","roles":["admin","editor"]}'`;

export const METHOD_TONE: Record<string, string> = {
    GET: 'text-brand-700 dark:text-brand-300',
    POST: 'text-sky-700 dark:text-sky-300',
    PUT: 'text-amber-700 dark:text-amber-300',
    PATCH: 'text-orange-700 dark:text-orange-300',
    DELETE: 'text-rose-700 dark:text-rose-300',
};

/** The command, read: method, address, headers, body. */
function Summary({ req }: { req: CurlRequest }) {
    return (
        <div className="grid gap-1.5 border-b border-slate-200 px-4 py-3 text-xs dark:border-white/10">
            <p className="flex min-w-0 items-center gap-2">
                <span
                    className={cn(
                        'font-mono font-semibold',
                        METHOD_TONE[req.method] ?? 'text-slate-700',
                    )}
                >
                    {req.method}
                </span>
                <span className="truncate font-mono text-slate-700 dark:text-slate-200">
                    {req.url}
                </span>
            </p>
            <p className="text-slate-500 dark:text-slate-400">
                {req.headers.length} header{req.headers.length === 1 ? '' : 's'}
                {req.body !== null && ` · body ${req.body.length} characters`}
                {req.form.length > 0 &&
                    ` · ${req.form.length} form field${req.form.length === 1 ? '' : 's'}`}
                {req.notes.length > 0 && ` · ${req.notes.join(' · ')}`}
            </p>
        </div>
    );
}

function useParsed(text: string) {
    const input = useDeferredValue(text);
    return useMemo(() => {
        if (!input.trim()) return null;
        try {
            return { req: parseCurl(input), error: '' };
        } catch (e) {
            return { req: null, error: (e as Error).message };
        }
    }, [input]);
}

function Convert({ operation }: { operation: Operation }) {
    const [text, setText] = usePreference('curl.text', '');
    const [lang, setLang] = usePreference<Language>('curl.lang', 'fetch');
    const parsed = useParsed(text);
    const code = parsed?.req ? toCode(parsed.req, lang) : '';
    const language = LANGUAGES.find((l) => l.value === lang)!.language;

    const { publish } = operation;
    useEffect(() => {
        publish(
            code
                ? {
                      cards: [
                          { label: LANGUAGES.find((l) => l.value === lang)!.label, text: code },
                      ],
                      text: code,
                  }
                : undefined,
        );
    }, [code, lang, publish]);

    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="cURL command"
                text={text}
                setText={setText}
                placeholder="curl https://api.example.com -H 'Accept: application/json'"
                sample={() => setText(SAMPLE)}
            />
            <Panel
                fill
                flush
                title="Code"
                actions={
                    <>
                        <Chips label="Language" value={lang} onChange={setLang} items={LANGUAGES} />
                        {code && <CopyChip text={code} what="code" />}
                    </>
                }
            >
                <Motion
                    motionKey={!parsed ? 'empty' : parsed.error ? 'error' : `${lang}`}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {!parsed ? (
                        <Empty
                            task="curl-convert"
                            title="The same request in code will appear here"
                            onSample={() => setText(SAMPLE)}
                        >
                            Paste a cURL command (Copy as cURL in your browser’s network panel gives
                            one). Pick fetch, axios, Python, Go, HTTPie or PowerShell.
                        </Empty>
                    ) : parsed.error || !parsed.req ? (
                        <div className="p-4">
                            <ToolError message={parsed.error} />
                        </div>
                    ) : (
                        <>
                            <Summary req={parsed.req} />
                            <pre
                                className="ws-scroll min-h-0 flex-1 overflow-auto p-4 font-mono text-xs leading-relaxed whitespace-pre"
                                // highlight() escapes the text before colouring it
                                dangerouslySetInnerHTML={{ __html: highlight(code, language) }}
                            />
                        </>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

function Test({ operation }: { operation: Operation }) {
    const send = useServerFn(sendRequest);
    const [text, setText] = usePreference('curl.text', '');
    const parsed = useParsed(text);
    const [response, setResponse] = useState<ResponseData | null>(null);
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);

    const run = async (cmd = text) => {
        let req: CurlRequest;
        try {
            req = parseCurl(cmd);
        } catch (e) {
            setError((e as Error).message);
            return;
        }
        if (req.form.length) {
            setError('Form uploads (-F) can’t be sent from here; use -d or --data-raw.');
            return;
        }
        setBusy(true);
        setError('');
        try {
            const res = await send({
                data: {
                    method: req.method as 'GET',
                    url: req.url,
                    headers: req.headers,
                    body: req.body ?? undefined,
                },
            });
            if (res.ok) setResponse(res.response);
            else {
                setResponse(null);
                setError(res.error);
            }
        } catch (e) {
            setError((e as Error).message || 'The request failed');
        } finally {
            setBusy(false);
        }
    };

    const { publish } = operation;
    useEffect(() => {
        publish(
            response
                ? {
                      cards: [
                          {
                              label: 'Status',
                              text: `${response.status} ${response.statusText}`,
                              detail: `${response.time} ms`,
                          },
                          {
                              label: 'Headers',
                              text: response.headers.map(([k, v]) => `${k}: ${v}`).join('\n'),
                          },
                          { label: 'Body', text: response.body },
                      ],
                      text: response.body,
                  }
                : undefined,
        );
    }, [publish, response]);

    const sample = () => {
        setText(SAMPLE);
        void run(SAMPLE);
    };
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="cURL command"
                text={text}
                setText={setText}
                placeholder="curl https://api.example.com -H 'Accept: application/json'"
                sample={() => setText(SAMPLE)}
                action={
                    <Button
                        variant="primary"
                        size="sm"
                        className="px-3"
                        disabled={busy || !parsed?.req}
                        onClick={() => void run()}
                    >
                        <HugeiconsIcon icon={PlayIcon} size={14} />
                        {busy ? 'Sending…' : 'Send'}
                    </Button>
                }
            />
            <Panel
                fill
                flush
                title="Response"
                actions={
                    response &&
                    !busy && <ResultActions operation={operation} filename="response.txt" />
                }
            >
                {parsed?.req && <Summary req={parsed.req} />}
                <Motion
                    motionKey={
                        busy
                            ? 'busy'
                            : error
                              ? 'error'
                              : response
                                ? `${response.time}${response.size}`
                                : 'empty'
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {busy ? (
                        <WorkSkeleton kind="http" label="Sending the request…" />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : response ? (
                        <ResponseView response={response} />
                    ) : (
                        <Empty
                            task="curl-run"
                            title="The response will appear here"
                            onSample={sample}
                        >
                            Paste a cURL command and press Send. It is sent from this site’s server
                            (so CORS doesn’t get in the way), to public addresses only.
                        </Empty>
                    )}
                </Motion>
            </Panel>
        </div>
    );
}

export default function CurlPage({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'curl-run' ? <Test operation={operation} /> : <Convert operation={operation} />;
}
