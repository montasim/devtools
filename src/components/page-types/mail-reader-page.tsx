import { Attachment01Icon, Mail01Icon } from '@hugeicons/core-free-icons';
import { useEffect, useState } from 'react';

import { MailMessage } from '@/components/page-types/mail-message';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import {
    BarSpacer,
    HistoryItem,
    HistoryList,
    InspectorSection,
    KeyValue,
} from '@/components/ui/workspace';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { FILE_LIMITS } from '@/lib/file-limits';
import { downloadBlob, downloadText } from '@/lib/download';
import { parseMsg } from '@/lib/msg';
import { parseEml, safeHtml, SAMPLE_EML, type Mail } from '@/lib/eml';
import { uniqueNames, zip } from '@/lib/file-formats';
import { bytesText } from '@/lib/recording';
import { fileNameFor } from '@/lib/shown-result';
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: Mail01Icon,
        title: 'Drop an email file',
        detail: 'Open .eml and Outlook .msg files on this device. Nothing is uploaded.',
        action: 'Choose file',
        limit: FILE_LIMITS.email,
    },
    work: {
        title: 'Reading the message',
        steps: [
            { label: 'Read the file', seconds: 0.6, total: 2.4, unit: 'MB' },
            { label: 'Decode the parts', seconds: 0.8 },
        ],
    },
    error: {
        title: 'Not an email file',
        detail: 'No message headers were found. Use a .eml or .msg file saved from a mail app.',
        action: 'Choose another',
    },
    warning: {
        title: 'Remote images blocked',
        detail: '3 images load from the sender’s server. They stay off so the sender can’t see you opened it.',
    },
};

const OUTLOOK: ToolStates = {
    ...STATES,
    error: {
        title: 'This Outlook message can’t be read',
        detail: 'The .msg file is damaged or not an Outlook message. Save it again from Outlook and try once more.',
        action: 'Choose another',
    },
};

const SAMPLE = parseEml(SAMPLE_EML) as Mail;
const SAMPLE_NAME = 'invoice-1042.eml';

const HISTORY: HistorySeed[] = [
    { label: 'Open invoice-1042.eml', kind: 'open', minutesAgo: 9 },
    { label: 'Show headers', kind: 'setting', minutesAgo: 6 },
    { label: 'Save invoice-1042.csv', kind: 'export', minutesAgo: 2 },
];

type Read = { file: File | undefined; mail: Mail | null; outlook: boolean };

function check(headers: string[], name: string) {
    const line = headers.find((header) => /^authentication-results:/i.test(header)) ?? '';
    return new RegExp(`${name}=(\\w+)`, 'i').exec(line)?.[1];
}

export function MailReaderPage({ title = 'Email reader', tasks, state }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'email-reader';
    const file = useOpenedFiles(id)[0];
    const [read, setRead] = useState<Read>({ file: undefined, mail: SAMPLE, outlook: false });
    useEffect(() => {
        if (!file) return;
        let current = true;
        void file
            .arrayBuffer()
            .then(async (buffer) => {
                const bytes = new Uint8Array(buffer);
                const outlook = /\.msg$/i.test(file.name);
                return { outlook, mail: outlook ? await parseMsg(bytes) : parseEml(bytes) };
            })
            .catch(() => ({ outlook: /\.msg$/i.test(file.name), mail: null }))
            .then((parsed) => current && setRead({ file, ...parsed }));
        return () => {
            current = false;
        };
    }, [file]);
    const opened =
        file && read.file === file ? read : { file: undefined, mail: SAMPLE, outlook: false };
    const mail = opened.mail;
    const name = opened.file?.name ?? SAMPLE_NAME;
    const base = fileNameFor(name, 'x').slice(0, -2);
    const parts = mail?.attachments ?? [];
    const spf = mail ? check(mail.headers, 'spf') : undefined;
    const dkim = mail ? check(mail.headers, 'dkim') : undefined;
    const attachmentsZip = async () => {
        const names = uniqueNames(parts.map((part) => part.name));
        downloadBlob(
            `${base}-attachments.zip`,
            zip(
                parts.map((part, index) => ({ name: names[index] ?? part.name, data: part.bytes })),
            ),
        );
    };
    return (
        <ToolWorkspace
            history={HISTORY}
            state={mail ? state : 'error'}
            states={opened.outlook ? OUTLOOK : STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name,
                detail: bytesText(opened.file?.size ?? SAMPLE_EML.length),
                icon: Mail01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: mail
                    ? [
                          {
                              label: 'Plain text (.txt)',
                              onSelect: () =>
                                  downloadText(
                                      `${base}.txt`,
                                      `Subject: ${mail.subject}\nFrom: ${mail.from}\nTo: ${mail.to}\nDate: ${mail.date}\n\n${mail.text}\n`,
                                  ),
                          },
                          {
                              label: 'Safe HTML preview (.html)',
                              onSelect: () =>
                                  downloadText(`${base}.html`, safeHtml(mail), 'text/html'),
                          },
                          {
                              label: 'Headers (.txt)',
                              onSelect: () =>
                                  downloadText(
                                      `${base}-headers.txt`,
                                      `${mail.headers.join('\n')}\n`,
                                  ),
                          },
                          ...(parts.length
                              ? [
                                    {
                                        label: 'Attachments (.zip)',
                                        onSelect: () => void attachmentsZip(),
                                    },
                                ]
                              : []),
                      ]
                    : [{ label: 'Plain text (.txt)' }],
            }}
            main={mail ? <MailMessage mail={mail} /> : null}
            status={
                <>
                    <StatusNote>
                        {parts.length === 1 ? '1 attachment' : `${parts.length} attachments`}
                    </StatusNote>
                    <BarSpacer />
                    {spf || dkim ? (
                        <StatusNote>
                            {[spf && `SPF ${spf}`, dkim && `DKIM ${dkim}`]
                                .filter(Boolean)
                                .join(' · ')}
                        </StatusNote>
                    ) : null}
                </>
            }
            inspectorLabel="Attachments"
            inspector={
                mail ? (
                    <>
                        <InspectorSection title={`Attachments · ${parts.length}`}>
                            <HistoryList label="Attachments">
                                {parts.map((part) => (
                                    <HistoryItem
                                        key={part.name}
                                        icon={Attachment01Icon}
                                        action={`Download ${part.name}`}
                                        onAction={() =>
                                            downloadBlob(
                                                part.name,
                                                new Blob([part.bytes.slice().buffer], {
                                                    type: part.type,
                                                }),
                                            )
                                        }
                                    >
                                        {part.name} · {bytesText(part.bytes.length)}
                                    </HistoryItem>
                                ))}
                            </HistoryList>
                        </InspectorSection>
                        <InspectorSection title="Message">
                            <KeyValue label="Format">MIME · {mail.contentType}</KeyValue>
                            <KeyValue label="Message-ID">{mail.messageId || 'None'}</KeyValue>
                            <KeyValue label="Size">{bytesText(mail.size)}</KeyValue>
                        </InspectorSection>
                    </>
                ) : null
            }
        />
    );
}
