import { PaneClearButton } from '@/features/json/components/editor-panel';
import {
    ComputerIcon,
    LayoutTwoColumnIcon,
    PlayIcon,
    RefreshIcon,
    SourceCodeIcon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import type { TaskId } from '@/features/json/tasks/registry';
import { DownloadAction, Empty, Panel, TextPane } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';
import { cn } from '@/lib/utils';
import { Segmented } from '@/components/ui/segmented';
import { StatusSpacer } from '@/components/workspace/mode';
import { CODE_SPLIT } from '@/features/security/components/layout';
import { SplitMode, StatusNote, utf8Size } from '@/features/security/components/split-mode';

import { usePreference } from '../preferences';
import {
    AddLibrary,
    type Caret,
    Explorer,
    ExplorerSection,
    libraryTag,
    outline,
    OutlineList,
    WithMinimap,
} from './code-chrome';

/** One pane filling the work area (Code only, Preview only). */
const ONE = 'flex h-full min-h-[360px] flex-col *:min-h-0 *:flex-1';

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

/** The preview's run: what is shown, Run as I type, and this run's console. */
function usePreview(page: string, frame: RefObject<HTMLIFrameElement | null>) {
    const [auto, setAuto] = usePreference('playground.auto', true);
    const [shown, setShown] = useState(page);
    const [run, setRun] = useState(0);
    // Console lines belong to one run of one document: a new one starts empty
    const [logs, setLogs] = useState<{ session: object; lines: LogLine[] }>({
        session: {},
        lines: [],
    });
    // Follow the code half a second after typing stops (or on Run when Run as I type is off)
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
    }, [frame, session]);
    return {
        auto,
        setAuto,
        doc,
        runKey: run,
        lines: logs.session === session ? logs.lines : [],
        clear: () => setLogs({ session, lines: [] }),
        rerun: () => {
            setShown(page);
            setRun((r) => r + 1);
        },
    };
}
type PreviewRun = ReturnType<typeof usePreview>;

/** The sandboxed preview: scripts run, but with no access to this site, its storage or cookies. */
function Preview({ run, frame }: { run: PreviewRun; frame: RefObject<HTMLIFrameElement | null> }) {
    const { lines } = run;
    return (
        <Panel fill title="Preview">
            <iframe
                ref={frame}
                key={run.runKey}
                title="Preview"
                srcDoc={run.doc}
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
                        <PaneClearButton
                            label="Clear console"
                            className="ml-auto"
                            onClick={run.clear}
                        />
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

/**
 * The spec's code mode: Run, Run as I type and the file tabs in the strip, the editor | the
 * preview with its console, and problems, language and size in the status bar.
 */
function CodeMode({
    page,
    filename,
    empty,
    tabs,
    language,
    source,
    editor,
    placeholder,
    caret,
}: {
    page: string;
    filename: string;
    empty: boolean;
    tabs?: ReactNode;
    language: string;
    source: string;
    editor: ReactNode;
    placeholder: ReactNode;
    /** Where the caret is in the open file, for the status bar. */
    caret?: Caret;
}) {
    const [layout, setLayout] = usePreference<'both' | 'code' | 'preview'>(
        'playground.layout',
        'both',
    );
    const frame = useRef<HTMLIFrameElement>(null);
    const run = usePreview(page, frame);
    const errors = run.lines.filter((line) => line.level === 'error').length;
    const warnings = run.lines.filter((line) => line.level === 'warn').length;
    const lineCount = source ? source.split('\n').length : 0;
    return (
        <SplitMode
            split={layout === 'both' ? CODE_SPLIT : ONE}
            options={
                <>
                    <Button variant="primary" size="sm" className="px-3" onClick={run.rerun}>
                        <HugeiconsIcon icon={run.auto ? RefreshIcon : PlayIcon} size={14} />
                        {run.auto ? 'Reload' : 'Run'}
                    </Button>
                    <label className="flex cursor-pointer items-center gap-1.5">
                        <Checkbox
                            checked={run.auto}
                            onCheckedChange={(c) => run.setAuto(c === true)}
                        />
                        Run as I type
                    </label>
                    {tabs}
                    <span className="ml-auto flex items-center gap-2">
                        <Segmented
                            variant="spec"
                            ariaLabel="Layout"
                            className="shrink-0"
                            value={layout}
                            onChange={setLayout}
                            items={[
                                {
                                    value: 'both',
                                    label: <HugeiconsIcon icon={LayoutTwoColumnIcon} size={15} />,
                                    title: 'Code and preview',
                                },
                                {
                                    value: 'code',
                                    label: <HugeiconsIcon icon={SourceCodeIcon} size={15} />,
                                    title: 'Code only',
                                },
                                {
                                    value: 'preview',
                                    label: <HugeiconsIcon icon={ComputerIcon} size={15} />,
                                    title: 'Preview only',
                                },
                            ]}
                        />
                        <DownloadAction
                            text={page}
                            file={filename}
                            mime="text/html"
                            label="Web page"
                            title="Code Playground preview"
                            disabled={empty}
                        />
                    </span>
                </>
            }
            status={
                <>
                    {empty ? (
                        <StatusNote>Write some code to run it</StatusNote>
                    ) : errors ? (
                        <StatusNote tone="err">
                            {errors} {errors === 1 ? 'error' : 'errors'}
                        </StatusNote>
                    ) : (
                        <StatusNote tone="ok">No problems</StatusNote>
                    )}
                    {warnings > 0 && (
                        <span>
                            {warnings} {warnings === 1 ? 'warning' : 'warnings'}
                        </span>
                    )}
                    <StatusSpacer />
                    {caret && (
                        <span>
                            Ln {caret.line}, Col {caret.col}
                        </span>
                    )}
                    <span>{language}</span>
                    <span>
                        {lineCount} {lineCount === 1 ? 'line' : 'lines'}
                    </span>
                    <span>{utf8Size(source)}</span>
                </>
            }
        >
            {layout !== 'preview' && editor}
            {layout !== 'code' && (empty ? placeholder : <Preview run={run} frame={frame} />)}
        </SplitMode>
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
    const [caret, setCaret] = useState<Caret>();
    usePublishPage(operation, page, !page.trim());
    return (
        <CodeMode
            page={page}
            filename="page.html"
            empty={!page.trim()}
            language="HTML"
            source={page}
            caret={caret}
            editor={
                <WithMinimap text={page} onCaret={setCaret}>
                    <TextPane
                        title="Your page"
                        text={page}
                        setText={setPage}
                        placeholder="<!doctype html> … a whole page: HTML, <style> and <script>"
                        onFileDrop={(file) => void file.text().then(setPage)}
                    />
                </WithMinimap>
            }
            placeholder={
                <Panel fill title="Preview">
                    <Empty task="web-playground" title="Your page will run here">
                        Write or paste a whole HTML page on the left. It runs in a sandbox as you
                        type; console output shows below it.
                    </Empty>
                </Panel>
            }
        />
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
    const label = FILES.find((f) => f.value === file)!.label;
    const [caret, setCaret] = useState<Caret>();
    const [jump, setJump] = useState<{ line: number }>();
    const symbols = useMemo(() => outline(value, file), [value, file]);
    const fileName = { html: 'index.html', css: 'style.css', js: 'script.js' }[file];
    // The breadcrumb: the last name at or above the caret
    const here = caret && symbols.filter((symbol) => symbol.line <= caret.line).at(-1);
    usePublishPage(operation, page, empty);
    return (
        <CodeMode
            page={page}
            filename="index.html"
            empty={empty}
            language={label}
            source={value}
            caret={caret}
            tabs={
                <Segmented
                    variant="spec"
                    ariaLabel="File"
                    className="shrink-0"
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
            }
            editor={
                <div className="flex min-h-0 min-w-0">
                    <Explorer
                        active={file}
                        onOpen={(id) => setFile(id as FileKind)}
                        files={[
                            {
                                id: 'html',
                                name: 'index.html',
                                filled: !!html.trim(),
                                tone: 'bg-orange-500',
                            },
                            {
                                id: 'css',
                                name: 'style.css',
                                filled: !!css.trim(),
                                tone: 'bg-sky-500',
                            },
                            {
                                id: 'js',
                                name: 'script.js',
                                filled: !!js.trim(),
                                tone: 'bg-yellow-400',
                            },
                        ]}
                    >
                        <ExplorerSection title="Libraries">
                            <AddLibrary onAdd={(url) => setHtml(libraryTag(url) + '\n' + html)} />
                        </ExplorerSection>
                        <ExplorerSection title="Outline">
                            <OutlineList symbols={symbols} onJump={(line) => setJump({ line })} />
                        </ExplorerSection>
                    </Explorer>
                    <WithMinimap text={value} onCaret={setCaret} jump={jump}>
                        <TextPane
                            title={`Your ${label}`}
                            heading={
                                <h2 className="mr-auto min-w-0 truncate text-sm font-semibold">
                                    {fileName}
                                    {here && (
                                        <span className="font-normal text-subtle">
                                            {' › '}
                                            {here.name}
                                        </span>
                                    )}
                                </h2>
                            }
                            text={value}
                            setText={setValue}
                            placeholder={
                                file === 'html'
                                    ? '<main>…</main> (the body; no <html> needed)'
                                    : file === 'css'
                                      ? 'body { … }'
                                      : "console.log('hello')"
                            }
                        />
                    </WithMinimap>
                </div>
            }
            placeholder={
                <Panel fill title="Preview">
                    <Empty task="web-live" title="Your page will run here">
                        Write HTML, CSS and JavaScript in their own tabs in the bar above. They run
                        together in a sandbox as you type.
                    </Empty>
                </Panel>
            }
        />
    );
}

export default function Playground({ task, operation }: { task: TaskId; operation: Operation }) {
    return task === 'web-live' ? (
        <LiveEditor operation={operation} />
    ) : (
        <SinglePage operation={operation} />
    );
}
