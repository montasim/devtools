import { Download01Icon, PlayIcon, RefreshIcon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { TaskId } from '@/features/json/tasks/registry';
import { Empty, Panel, SPLIT, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { saveFile } from '@/lib/download';
import { cn } from '@/lib/utils';

import { usePreference } from '../preferences';
import { Chips } from './kit';

const PAGE_SAMPLE = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Counter</title>
  <style>
    body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 90vh; margin: 0; background: #f8fafc; }
    .card { padding: 2rem 2.5rem; border-radius: 16px; background: #fff; box-shadow: 0 8px 24px rgb(15 23 42 / .08); text-align: center; }
    button { font: inherit; padding: .5rem 1.25rem; border: 0; border-radius: 999px; background: #2f9e66; color: #fff; cursor: pointer; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Hello, playground</h1>
    <p>Clicked <strong id="count">0</strong> times</p>
    <button id="add">Click me</button>
  </div>
  <script>
    let n = 0;
    document.getElementById('add').onclick = () => {
      document.getElementById('count').textContent = ++n;
      console.log('clicks:', n);
    };
  </script>
</body>
</html>`;
const LIVE_SAMPLE = {
    html: `<main class="card">
  <h1>Live editor</h1>
  <p>Edit HTML, CSS and JavaScript; the preview follows.</p>
  <button id="theme">Toggle theme</button>
</main>`,
    css: `body { font-family: system-ui, sans-serif; display: grid; place-items: center; min-height: 90vh; margin: 0; background: #f8fafc; color: #0f172a; transition: background .3s, color .3s; }
body.dark { background: #0f172a; color: #f8fafc; }
.card { padding: 2rem; border-radius: 16px; border: 1px solid #e2e8f0; text-align: center; }
button { font: inherit; padding: .5rem 1rem; border-radius: 8px; border: 1px solid currentColor; background: none; color: inherit; cursor: pointer; }`,
    js: `document.getElementById('theme').addEventListener('click', () => {
  document.body.classList.toggle('dark');
  console.log('dark mode:', document.body.classList.contains('dark'));
});`,
};

/** Sends console output and errors from the frame to this page (the frame has no other way out). */
const CONSOLE_BRIDGE = `<script>(()=>{const send=(level,args)=>{try{parent.postMessage({playground:1,level,text:args.map(a=>{try{return typeof a==='string'?a:JSON.stringify(a)}catch{return String(a)}}).join(' ')},'*')}catch{}};for(const level of ['log','info','warn','error']){const orig=console[level];console[level]=(...a)=>{send(level,a);orig.apply(console,a)}}addEventListener('error',e=>send('error',[e.message+(e.lineno?' (line '+e.lineno+')':'')]));addEventListener('unhandledrejection',e=>send('error',['Unhandled promise: '+(e.reason&&e.reason.message||e.reason)]));})()</script>`;

/** The bridge goes first in <head> (before a doctype it would switch the page to quirks mode). */
function withBridge(page: string) {
    for (const re of [/<head\b[^>]*>/i, /<html\b[^>]*>/i, /<!doctype[^>]*>/i]) {
        const m = re.exec(page);
        if (m)
            return (
                page.slice(0, m.index + m[0].length) +
                CONSOLE_BRIDGE +
                page.slice(m.index + m[0].length)
            );
    }
    return CONSOLE_BRIDGE + page;
}

/** HTML, CSS and JS as one page. A "</script>" in the JS is broken up so it can't end the tag early. */
const compose = (html: string, css: string, js: string) => `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<style>
${css}
</style>
</head>
<body>
${html}
<script>
${js.replace(/<\/script/gi, '<\\/script')}
</script>
</body>
</html>`;

interface LogLine {
    level: 'log' | 'info' | 'warn' | 'error';
    text: string;
}

/** The sandboxed preview: scripts run, but with no access to this site, its storage or cookies. */
function Preview({ page, filename }: { page: string; filename: string }) {
    const [auto, setAuto] = usePreference('playground.auto', true);
    const [shown, setShown] = useState(page);
    const [run, setRun] = useState(0);
    // Console lines belong to one run of one document: a new one starts empty
    const [logs, setLogs] = useState<{ session: object; lines: LogLine[] }>({
        session: {},
        lines: [],
    });
    const frame = useRef<HTMLIFrameElement>(null);

    // Follow the code half a second after typing stops (or on Run when Auto is off)
    useEffect(() => {
        if (!auto) return;
        const id = window.setTimeout(() => setShown(page), 500);
        return () => window.clearTimeout(id);
    }, [auto, page]);
    const doc = useMemo(() => withBridge(shown), [shown]);
    // One session per document and run: its console starts empty
    const session = useMemo(() => ({ doc, run }), [doc, run]);
    useEffect(() => {
        // Only the frame's own messages, and only into this session's console
        const onMessage = (e: MessageEvent) => {
            if (e.source !== frame.current?.contentWindow || !e.data?.playground) return;
            const line = { level: e.data.level, text: String(e.data.text) };
            setLogs((l) =>
                l.session === session
                    ? { session, lines: [...l.lines.slice(-199), line] }
                    : { session, lines: [line] },
            );
        };
        window.addEventListener('message', onMessage);
        return () => window.removeEventListener('message', onMessage);
    }, [session]);
    const lines = logs.session === session ? logs.lines : [];

    return (
        <Panel
            fill
            title="Preview"
            actions={
                <>
                    <label
                        className="flex cursor-pointer items-center gap-1.5 text-xs"
                        title="Update the preview as you type"
                    >
                        <Checkbox checked={auto} onCheckedChange={(c) => setAuto(c === true)} />
                        Auto
                    </label>
                    <Button
                        variant="primary"
                        size="sm"
                        className="px-3"
                        onClick={() => {
                            setShown(page);
                            setRun((r) => r + 1);
                        }}
                    >
                        <HugeiconsIcon icon={auto ? RefreshIcon : PlayIcon} size={14} />
                        {auto ? 'Reload' : 'Run'}
                    </Button>
                    <Button
                        variant="primary"
                        size="sm"
                        className="px-3"
                        disabled={!page.trim()}
                        onClick={() => saveFile(page, filename, 'text/html')}
                    >
                        <HugeiconsIcon icon={Download01Icon} size={14} />
                        .html
                    </Button>
                </>
            }
        >
            <iframe
                ref={frame}
                key={run}
                title="Preview"
                srcDoc={doc}
                sandbox="allow-scripts allow-modals allow-forms"
                className="min-h-0 w-full flex-1 border-0 bg-white"
            />
            <section
                aria-label="Console"
                className="max-h-44 shrink-0 border-t border-slate-200 dark:border-white/10"
            >
                <div className="flex h-9 items-center gap-2 bg-slate-50 px-4 text-xs dark:bg-zinc-800/60">
                    <span className="font-semibold tracking-wide text-slate-600 uppercase dark:text-slate-300">
                        Console
                    </span>
                    <span className="text-slate-400 tabular-nums">{lines.length}</span>
                    {lines.length > 0 && (
                        <button
                            type="button"
                            onClick={() => setLogs({ session, lines: [] })}
                            className="ml-auto text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                        >
                            Clear
                        </button>
                    )}
                </div>
                <ol className="ws-scroll max-h-35 overflow-y-auto font-mono text-xs">
                    {lines.length ? (
                        lines.map((l, i) => (
                            <li
                                key={i}
                                className={cn(
                                    'border-b border-slate-100 px-4 py-1 break-all whitespace-pre-wrap dark:border-white/5',
                                    l.level === 'error'
                                        ? 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300'
                                        : l.level === 'warn'
                                          ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200'
                                          : 'text-slate-700 dark:text-slate-300',
                                )}
                            >
                                {l.text}
                            </li>
                        ))
                    ) : (
                        <li className="px-4 py-2 text-slate-400">
                            console.log output and errors appear here
                        </li>
                    )}
                </ol>
            </section>
        </Panel>
    );
}

/** What Save / Share keep: the page's code. */
function usePublishPage(operation: Operation, page: string, empty: boolean) {
    const { publish } = operation;
    useEffect(() => {
        publish(empty ? undefined : { cards: [{ label: 'Page', text: page }], text: page });
    }, [empty, page, publish]);
}

function SinglePage({ operation }: { operation: Operation }) {
    const [page, setPage] = usePreference('playground.page', '');
    usePublishPage(operation, page, !page.trim());
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="Your page"
                text={page}
                setText={setPage}
                placeholder="<!doctype html> … a whole page: HTML, <style> and <script>"
                sample={() => setPage(PAGE_SAMPLE)}
                onFileDrop={(file) => void file.text().then(setPage)}
            />
            {page.trim() ? (
                <Preview page={page} filename="page.html" />
            ) : (
                <Panel fill title="Preview">
                    <Empty
                        task="web-playground"
                        title="Your page will run here"
                        onSample={() => setPage(PAGE_SAMPLE)}
                    >
                        Write or paste a whole HTML page on the left. It runs in a sandbox as you
                        type; console output shows below it.
                    </Empty>
                </Panel>
            )}
        </div>
    );
}

const FILES = [
    { value: 'html', label: 'HTML' },
    { value: 'css', label: 'CSS' },
    { value: 'js', label: 'JavaScript' },
] as const;
type FileKind = (typeof FILES)[number]['value'];

function LiveEditor({ operation }: { operation: Operation }) {
    const [html, setHtml] = usePreference('playground.html', '');
    const [css, setCss] = usePreference('playground.css', '');
    const [js, setJs] = usePreference('playground.js', '');
    const [file, setFile] = usePreference<FileKind>('playground.file', 'html');
    const value = { html, css, js }[file];
    const setValue = { html: setHtml, css: setCss, js: setJs }[file];
    const empty = !html.trim() && !css.trim() && !js.trim();
    const page = useMemo(() => compose(html, css, js), [css, html, js]);
    usePublishPage(operation, page, empty);
    const sample = () => {
        setHtml(LIVE_SAMPLE.html);
        setCss(LIVE_SAMPLE.css);
        setJs(LIVE_SAMPLE.js);
    };
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title={`Your ${FILES.find((f) => f.value === file)!.label}`}
                text={value}
                setText={setValue}
                placeholder={
                    file === 'html'
                        ? '<main>…</main> (the body; no <html> needed)'
                        : file === 'css'
                          ? 'body { … }'
                          : "console.log('hello')"
                }
                sample={sample}
                top={
                    <div className="border-b border-slate-200 px-3 py-2 dark:border-white/10">
                        <Chips
                            label="File"
                            value={file}
                            onChange={setFile}
                            items={FILES.map((f) => ({
                                value: f.value,
                                label: (
                                    <>
                                        {f.label}
                                        {({ html, css, js }[f.value].trim() && (
                                            <span
                                                aria-hidden
                                                className="ml-1.5 inline-block size-1.5 rounded-full bg-brand-500 align-middle"
                                            />
                                        )) ||
                                            null}
                                    </>
                                ),
                            }))}
                        />
                    </div>
                }
            />
            {empty ? (
                <Panel fill title="Preview">
                    <Empty task="web-live" title="Your page will run here" onSample={sample}>
                        Write HTML, CSS and JavaScript in their own tabs on the left. They run
                        together in a sandbox as you type.
                    </Empty>
                </Panel>
            ) : (
                <Preview page={page} filename="index.html" />
            )}
        </div>
    );
}

export default function Playground({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'web-live' ? (
        <LiveEditor operation={operation} />
    ) : (
        <SinglePage operation={operation} />
    );
}
