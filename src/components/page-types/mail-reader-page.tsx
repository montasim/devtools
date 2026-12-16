import { Attachment01Icon, Mail01Icon } from '@hugeicons/core-free-icons';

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
import type { HistorySeed } from '@/lib/tool-history';

const STATES: ToolStates = {
    drop: {
        icon: Mail01Icon,
        title: 'Drop an email file',
        detail: 'Open .eml and Outlook .msg files on this device. Nothing is uploaded.',
        action: 'Choose file',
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

const ATTACHMENTS = [
    ['invoice-1042.pdf', '182 KB'],
    ['q1-plan.docx', '2.1 MB'],
];

const HISTORY: HistorySeed[] = [
    { label: 'Open invoice-1042.eml', kind: 'open', minutesAgo: 9 },
    { label: 'Show headers', kind: 'setting', minutesAgo: 6 },
    { label: 'Save invoice-1042.pdf', kind: 'export', minutesAgo: 2 },
];

export function MailReaderPage({ title = 'Email reader', tasks, state }: PageTypeProps) {
    return (
        <ToolWorkspace
            history={HISTORY}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            file={{
                name: 'invoice-1042.eml',
                detail: '2.4 MB',
                icon: Mail01Icon,
                onRemove: () => undefined,
            }}
            canUndo
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    { label: 'Plain text (.txt)' },
                    { label: 'Safe HTML (.html)' },
                    ...ATTACHMENTS.map(([name]) => ({ label: `Attachment ${name}` })),
                ],
            }}
            main={<MailMessage />}
            status={
                <>
                    <StatusNote>2 attachments · 3 remote images blocked</StatusNote>
                    <BarSpacer />
                    <StatusNote>SPF pass · DKIM pass</StatusNote>
                </>
            }
            inspectorLabel="Attachments"
            inspector={
                <>
                    <InspectorSection title="Attachments · 2">
                        <HistoryList label="Attachments">
                            {ATTACHMENTS.map(([name, size]) => (
                                <HistoryItem key={name} icon={Attachment01Icon}>
                                    {name} · {size}
                                </HistoryItem>
                            ))}
                        </HistoryList>
                    </InspectorSection>
                    <InspectorSection title="Message">
                        <KeyValue label="Format">MIME · multipart/mixed</KeyValue>
                        <KeyValue label="Message-ID">&lt;8f2a@example.org&gt;</KeyValue>
                        <KeyValue label="Size">2.4 MB</KeyValue>
                    </InspectorSection>
                </>
            }
        />
    );
}
