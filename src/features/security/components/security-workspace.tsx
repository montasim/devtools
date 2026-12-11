import { useNavigate } from '@tanstack/react-router';
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { toast } from 'sonner';

import { SiteFooter } from '@/components/layout/site-footer';
import { SAVE_FORM_ID, SaveDialog } from '@/features/json/components/save-dialog';
import { TaskToolbar } from '@/features/json/components/task-toolbar';
import {
    keepsInLibrary,
    TASKS,
    type TaskId,
    taskLink,
    toolOf,
    toolOrder,
} from '@/features/json/tasks/registry';
import { usePastedInput } from '@/features/library/paste-input';
import { hasLinkToolHero, LinkToolHero } from '@/features/share/components/link-tool-hero';
import { ShareDialog } from '@/features/share/components/share-dialog';
import type { ShareOptions } from '@/features/share/schemas';
import { useLibraryStore } from '@/stores/library-store';
import { useSecuritySnapshot } from '../snapshot';
import { MAIN, SecuritySkeleton } from './skeletons';
import { UTILITY_LIVE, UtilityContent } from '@/features/utilities/components/utility-content';

const DigestTool = lazy(() => import('./digest-tool'));
const PasswordHashTool = lazy(() => import('./password-hash-tool'));
const RsaTool = lazy(() => import('./rsa-tool'));
const SshTool = lazy(() => import('./ssh-tool'));
const CertificateTool = lazy(() => import('./certificate-tool'));
const Generators = lazy(() => import('./generators'));
const PasswordStrength = lazy(() => import('./password-strength'));
const SampleData = lazy(() => import('./sample-data'));
const SavedReport = lazy(() => import('./saved-report'));

export interface ReportCard {
    label: string;
    text: string;
    detail?: string;
    file?: string;
    group?: string;
}

export interface Report {
    cards: ReportCard[];
    match?: boolean;
    phraseMode?: boolean;
    snapshot?: boolean;
    summary?: string;
    text?: string;
    file?: string;
    shareText?: string;
    /** Options a share link keeps (Share: the text's format). */
    shareOptions?: ShareOptions;
    /** The page's own name for the result: Save and Share start with it. */
    title?: string;
}

export interface Operation {
    busy: boolean;
    initialInput?: string;
    /** Settings handed with the input (Open in tool from the AI Workspace). */
    initialSettings?: Record<string, unknown>;
    /** "Tool · Task": the heading of downloaded documents. */
    title: string;
    result?: Report;
    text: string;
    error: string;
    save?: () => void;
    share?: () => void;
    run: (produce: () => Report | Promise<Report>) => void;
    /** For pages whose result follows what you type (no Run step): what Save / Share keep, or nothing. */
    publish: (report: Report | undefined) => void;
    clear: () => void;
}

/** Pages that publish a live report rather than running something. */
const LIVE = new Set<TaskId>([
    ...UTILITY_LIVE,
    'password-strength',
    'password-samples',
    'passphrase-samples',
]);

function SecurityContent({ task, operation }: { task: TaskId; operation: Operation }) {
    // A saved report opened from My library: shown as saved, until the person starts over
    if (LIVE.has(task) && operation.result?.snapshot)
        return <SavedReport text={operation.text} onClear={operation.clear} />;
    switch (task) {
        case 'hash-generate':
        case 'hash-hmac':
            return <DigestTool hmac={task === 'hash-hmac'} operation={operation} />;
        case 'password-generate':
        case 'passphrase-generate':
            return <Generators phraseOnly={task === 'passphrase-generate'} operation={operation} />;
        case 'password-strength':
            return <PasswordStrength operation={operation} />;
        case 'password-samples':
        case 'passphrase-samples':
            return <SampleData words={task === 'passphrase-samples'} operation={operation} />;
        case 'password-hash':
        case 'password-verify':
            return <PasswordHashTool verify={task === 'password-verify'} operation={operation} />;
        case 'rsa-generate':
            return <RsaTool operation={operation} />;
        case 'ssh-generate':
            return <SshTool operation={operation} />;
        case 'cert-decode':
            return <CertificateTool operation={operation} />;
        default:
            // Generators, converters and references
            return <UtilityContent task={task} operation={operation} />;
    }
}

function reportText(report: Report) {
    return report.text ?? report.cards.map(({ label, text }) => `${label}\n${text}`).join('\n\n');
}

function SecurityTask({ task, pasteRevision }: { task: TaskId; pasteRevision: number }) {
    const [[initialInput, initialSettings]] = useState(() => {
        const paste = usePastedInput.getState();
        return paste.task === task
            ? ([paste.content, paste.settings] as const)
            : ([undefined, undefined] as const);
    });
    useEffect(() => {
        if (initialInput !== undefined) usePastedInput.getState().release(pasteRevision);
    }, [initialInput, pasteRevision]);
    const navigate = useNavigate();
    const savedResult = useSecuritySnapshot((s) => (s.item?.task === task ? s.item : null));
    const clearSnapshot = useSecuritySnapshot((s) => s.clear);
    const revision = useRef(0);
    const [report, setReport] = useState<Report>();
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [saveOpen, setSaveOpen] = useState(false);
    const [shareOpen, setShareOpen] = useState(false);
    const save = useLibraryStore((s) => s.save);
    const addLink = useLibraryStore((s) => s.addLink);
    const remember = useLibraryStore((s) => s.remember);
    const def = TASKS[task];
    const tool = toolOf(task);
    const library = keepsInLibrary(task);
    const select = (next: TaskId) => {
        void navigate(taskLink(next));
    };

    const result: Report | undefined =
        report ??
        (savedResult
            ? {
                  text: savedResult.content,
                  snapshot: true,
                  cards: [{ label: 'Result snapshot', text: savedResult.content }],
              }
            : undefined);
    const text = result ? reportText(result) : '';
    const shareText =
        result?.shareText ?? (task === 'rsa-generate' || task === 'ssh-generate' ? '' : text);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's' && library) {
                event.preventDefault();
                if (saveOpen)
                    document.querySelector<HTMLFormElement>(`#${SAVE_FORM_ID}`)?.requestSubmit();
                else if (text && !busy) setSaveOpen(true);
            }
            if (!event.altKey || !['ArrowDown', 'ArrowUp'].includes(event.key)) return;
            event.preventDefault();
            const order = toolOrder(tool.id);
            const step = event.key === 'ArrowDown' ? 1 : -1;
            void navigate(
                taskLink(order[(order.indexOf(task) + step + order.length) % order.length]),
            );
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [busy, library, navigate, saveOpen, task, text, tool.id]);

    const clear = useCallback(() => {
        revision.current++;
        clearSnapshot();
        setBusy(false);
        setReport(undefined);
        setError('');
    }, [clearSnapshot]);
    const publish = useCallback<Operation['publish']>((value) => {
        revision.current++;
        setBusy(false);
        setError('');
        setReport(value);
    }, []);
    const run = useCallback<Operation['run']>(
        async (produce) => {
            clear();
            const request = revision.current;
            setBusy(true);
            try {
                const value = await produce();
                if (request !== revision.current) return;
                setReport(value);
                if (library && task !== 'password-generate' && task !== 'passphrase-generate') {
                    // Recent keeps derived results. The RSA report provides its public part separately.
                    remember({ task, content: value.shareText ?? reportText(value) });
                }
            } catch (cause) {
                if (request === revision.current)
                    setError(cause instanceof Error ? cause.message : String(cause));
            } finally {
                if (request === revision.current) setBusy(false);
            }
        },
        [clear, library, remember, task],
    );
    const canSave = library && !!text && !busy;
    const canShare = library && !!shareText && !busy;
    const operation: Operation = {
        busy,
        initialInput,
        initialSettings,
        title: `${tool.name} · ${def.label}`,
        run,
        publish,
        clear,
        result,
        text,
        error,
        save: canSave ? () => setSaveOpen(true) : undefined,
        share: canShare ? () => setShareOpen(true) : undefined,
    };

    return (
        <>
            {/* While a page's code loads, its task bar and its content show in outline together */}
            <Suspense fallback={<SecuritySkeleton task={task} />}>
                <LinkToolHero task={task} />
                <TaskToolbar
                    task={task}
                    lastTask={task}
                    library={library}
                    canSave={canSave}
                    canShare={canShare}
                    inputEmpty={!canSave}
                    showHeading={!hasLinkToolHero(task)}
                    emptyHint={
                        busy ? 'Working…' : 'Nothing to save or share yet — make a result first'
                    }
                    onPick={select}
                    onSave={() => setSaveOpen(true)}
                    onShare={() => setShareOpen(true)}
                />
                <main id="main" data-guide="app-main" className={MAIN}>
                    <SecurityContent task={task} operation={operation} />
                </main>
                {hasLinkToolHero(task) && <SiteFooter />}
            </Suspense>
            {library && (
                <>
                    <SaveDialog
                        open={saveOpen}
                        onOpenChange={setSaveOpen}
                        task={task}
                        defaultTitle={result?.title}
                        onSave={(title) => {
                            // What may leave the page (no private keys), as Share and Recent keep
                            save({ task, title, content: result?.shareText ?? text });
                            setSaveOpen(false);
                            toast.success(`Saved “${title}”`);
                        }}
                    />
                    <ShareDialog
                        open={shareOpen}
                        onOpenChange={setShareOpen}
                        task={task}
                        content={shareText}
                        options={result?.shareOptions ?? {}}
                        defaultTitle={result?.title}
                        onCreated={addLink}
                    />
                </>
            )}
        </>
    );
}

export default function SecurityWorkspace({ task }: { task: TaskId }) {
    const pasteRevision = usePastedInput((s) => (s.task === task ? s.revision : 0));
    return (
        <SecurityTask key={`${task}:${pasteRevision}`} task={task} pasteRevision={pasteRevision} />
    );
}
