import { FileDropZone } from '@/features/library/file-drop-zone';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { useIncomingFile } from '@/features/library/file-handoff';
import { useFileRouting } from '@/features/library/file-routing';
import { File01Icon } from '@hugeicons/core-free-icons';
import { type DragEvent, useEffect, useMemo, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Segmented } from '@/components/ui/segmented';
import { DownloadButton } from '@/features/json/components/download-button';
import { PaneImportButton } from '@/features/json/components/editor-panel';
import { CopyChip } from '@/features/json/components/result/cards-view';
import { NoMatches } from '@/features/json/components/result/states';
import { FileNameDialog } from '@/features/json/download/file-name-dialog';
import { useDownload } from '@/features/json/download/use-download';
import { ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel, SPLIT } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { sizeLabel } from '@/features/image/image';
import { fileBase, saveFile } from '@/lib/download';

import { emailPreview } from '../email-html';
import { MAX_EMAIL_BYTES, type MailMessage } from '../email-reader';

const VIEWS = [
    { value: 'text', label: 'Plain text' },
    { value: 'html', label: 'HTML' },
    { value: 'headers', label: 'Headers' },
] as const;
const VIEW_ITEMS = [...VIEWS];

type View = (typeof VIEWS)[number]['value'];
type ReadResult = { mail?: MailMessage; error?: string };

export default function EmailReaderPage() {
    const redirectFile = useFileRouting();
    const [importOpen, setImportOpen] = useState(false);
    const worker = useRef<Worker | undefined>(undefined);
    const revision = useRef(0);
    const [name, setName] = useState('');
    const [mail, setMail] = useState<MailMessage>();
    const [view, setView] = useState<View>('text');
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');
    const [version, setVersion] = useState(0);
    const download = useDownload();
    const html = useMemo(() => (mail?.html ? emailPreview(mail.html) : ''), [mail]);
    const parts = { text: mail?.text ?? '', headers: mail?.headers ?? '', html };
    const content = parts[view];

    useEffect(
        () => () => {
            revision.current++;
            worker.current?.terminate();
        },
        [],
    );

    const open = async (file?: File) => {
        if (file && (await redirectFile(file))) return;
        if (!file) return;
        const current = ++revision.current;
        worker.current?.terminate();
        worker.current = undefined;
        setName(file.name);
        setBusy(true);
        setMail(undefined);
        setError('');
        const complete = (result: ReadResult) => {
            if (current !== revision.current) return;
            worker.current?.terminate();
            worker.current = undefined;
            setBusy(false);
            if (result.mail) {
                setMail(result.mail);
                setView(result.mail.text ? 'text' : result.mail.html ? 'html' : 'headers');
                setVersion(current);
            } else setError(result.error ?? 'The message could not be read.');
        };
        try {
            if (file.size > MAX_EMAIL_BYTES)
                throw new Error('Choose a message no larger than 20 MB.');
            const bytes = await file.arrayBuffer();
            if (current !== revision.current) return;
            const parser = new Worker(new URL('../email-reader.worker.ts', import.meta.url), {
                type: 'module',
            });
            worker.current = parser;
            parser.onmessage = (event: MessageEvent<ReadResult>) => complete(event.data);
            parser.onerror = () => complete({ error: 'The local message reader could not start.' });
            parser.postMessage({ bytes, name: file.name }, [bytes]);
        } catch (cause) {
            complete({
                error: cause instanceof Error ? cause.message : 'Could not open the file.',
            });
        }
    };
    useIncomingFile('mail-read', (file) => void open(file));
    const drop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        void open(event.dataTransfer.files[0]);
    };

    const fileName = fileBase(name) || 'message';
    const formats = VIEWS.filter(({ value }) => parts[value])
        .map(({ value, label }) => ({
            id: value,
            group: 'Data' as const,
            label,
            hint: value === 'html' ? 'Save the safe HTML preview' : 'Save as text',
            icon: File01Icon,
            isDefault: value === view,
            file:
                fileName +
                (value === 'headers' ? '-headers.txt' : value === 'html' ? '.html' : '.txt'),
            build: async () => ({
                data: parts[value],
                mime: value === 'html' ? 'text/html' : 'text/plain',
            }),
        }))
        .sort((a, b) => Number(b.isDefault) - Number(a.isDefault));

    return (
        <div className={SPLIT} data-enter-group>
            <Panel
                fill
                title="Message"
                actions={<PaneImportButton onClick={() => setImportOpen(true)} />}
            >
                <ImportDialog
                    open={importOpen}
                    onOpenChange={setImportOpen}
                    title="Import email message"
                    into="the message panel"
                    maxBytes={MAX_EMAIL_BYTES}
                    fileLabel="EML and Outlook MSG files"
                    accept=".eml,.msg"
                    onFiles={([file]) => void open(file)}
                />
                <div
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={drop}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {busy ? (
                        <WorkSkeleton kind="report" label="Reading the message" />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : !mail ? (
                        <FileDropZone
                            className="m-4"
                            accept=".eml,.msg"
                            onChooseFiles={([file]) => void open(file)}
                            prompt="Drop an email file here"
                            hint="EML and Outlook MSG files up to 20 MB."
                        />
                    ) : (
                        <div className="sec-cascade space-y-4 p-4">
                            <p className="text-xs break-all text-slate-500">
                                {name} · {mail.format}
                            </p>
                            <dl className="grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-2 text-sm">
                                {[
                                    ['Subject', mail.subject],
                                    ['From', mail.from],
                                    ['To', mail.to],
                                    ['Cc', mail.cc],
                                    ['Date', mail.date],
                                ].map(([label, value]) => (
                                    <div key={label} className="contents">
                                        <dt className="font-medium">{label}</dt>
                                        <dd className="break-words">{value || '—'}</dd>
                                    </div>
                                ))}
                            </dl>
                            <div className="border-t pt-3">
                                <h3 className="text-sm font-semibold">Attachments</h3>
                                {mail.attachments.length ? (
                                    <ul className="divide-y">
                                        {mail.attachments.map((attachment, index) => (
                                            <li
                                                key={index}
                                                className="flex items-center justify-between gap-2 py-2"
                                            >
                                                <span
                                                    className="min-w-0 truncate text-xs"
                                                    title={attachment.name}
                                                >
                                                    {attachment.name} ·{' '}
                                                    {sizeLabel(attachment.bytes.byteLength)}
                                                </span>
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    aria-label={'Download ' + attachment.name}
                                                    onClick={() =>
                                                        saveFile(
                                                            new Blob([attachment.bytes], {
                                                                type: 'application/octet-stream',
                                                            }),
                                                            attachment.name,
                                                        )
                                                    }
                                                >
                                                    Download
                                                </Button>
                                            </li>
                                        ))}
                                    </ul>
                                ) : (
                                    <p className="mt-1 text-sm text-slate-500">
                                        This message has no downloadable attachments.
                                    </p>
                                )}
                                {!!mail.missingAttachments && (
                                    <p className="mt-2 text-xs text-slate-500">
                                        Some embedded attachments could not be read.
                                    </p>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </Panel>
            <Panel
                fill
                flush
                title="Content"
                actions={
                    <>
                        <Segmented
                            variant="options"
                            ariaLabel="Message view"
                            value={view}
                            onChange={setView}
                            items={VIEW_ITEMS}
                        />
                        {content && (
                            <CopyChip
                                text={content}
                                what={
                                    view === 'html'
                                        ? 'safe HTML'
                                        : view === 'headers'
                                          ? 'headers'
                                          : 'message text'
                                }
                            />
                        )}
                        <DownloadButton
                            formats={formats}
                            disabled={!formats.length}
                            onPick={download.start}
                        />
                    </>
                }
            >
                <Motion
                    motionKey={busy ? 'pending' : mail ? version + '-' + view : 'empty'}
                    className="panel-scroll flex min-h-0 flex-1 flex-col overflow-auto"
                >
                    {busy ? (
                        <WorkSkeleton kind="report" label="Decoding email content" />
                    ) : !mail ? (
                        <Empty task="mail-read" title="Message content will appear here">
                            Open a message to read its body and headers.
                        </Empty>
                    ) : !content ? (
                        <NoMatches title="This view has no content">
                            Try another view of this message.
                        </NoMatches>
                    ) : view === 'html' ? (
                        <>
                            <p className="border-b px-4 py-2 text-xs text-slate-500">
                                Formatting preview · images and links are disabled
                            </p>
                            <iframe
                                title="Email formatting preview"
                                sandbox=""
                                srcDoc={html}
                                className="min-h-72 w-full flex-1 border-0"
                            />
                        </>
                    ) : (
                        <pre className="p-4 text-sm break-words whitespace-pre-wrap">{content}</pre>
                    )}
                </Motion>
            </Panel>
            <FileNameDialog
                request={download.pending}
                onCancel={download.cancel}
                onConfirm={download.confirm}
            />
        </div>
    );
}
