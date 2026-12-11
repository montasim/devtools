import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { decodeCertificate, isLikelyPem } from '@legacy/cert-decoder/utils/cert-parser';
import type { ChatViewProps } from '@/features/ai/workspace/chat-views';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { useHandedInput } from '@/features/library/paste-input';
import { cn } from '@/lib/utils';

import { certificateStatus } from '../checks';
import { ChatFrame } from './chat-frame';
import { ResultActions, ResultValue, resultDividers, ToolError } from './security-results';
import type { Operation, Report, ReportCard } from './security-workspace';
import { Empty, Motion, Panel, reportKey, SPLIT, TextPane } from './security-ui';
import { WorkSkeleton } from './skeletons';

const SAMPLE_HINT =
    '-----BEGIN CERTIFICATE-----\nPaste or drop a PEM certificate\n-----END CERTIFICATE-----';

type Certificate = Omit<Awaited<ReturnType<typeof decodeCertificate>>, 'rawPem'>;

/** The decoded certificate as grouped cards (the page's report and the chat's view). */
function certificateCards(cert: Certificate, summary: string): ReportCard[] {
    const lines = (items: { label: string; value: string }[]) =>
        items.map(({ label, value }) => `${label}: ${value}`).join('\n');
    return [
        { label: 'Subject', text: lines(cert.subject), group: 'Identity' },
        { label: 'Issuer', text: lines(cert.issuer), group: 'Identity' },
        {
            label: 'Validity',
            group: 'Details',
            text: `From ${cert.notBefore}\nUntil ${cert.notAfter}`,
            detail: `${cert.validityDays} days · ${summary}`,
        },
        {
            label: 'Certificate',
            group: 'Details',
            text: `Version: ${cert.version}\nSerial: ${cert.serialNumber}\nSignature: ${cert.signatureAlgorithm}`,
        },
        {
            label: 'Public key',
            group: 'Details',
            text: `${cert.publicKeyAlgorithm} · ${cert.publicKeySize}`,
        },
        { label: 'SHA-256', group: 'Fingerprints', text: cert.fingerprintSHA256 },
        { label: 'SHA-1', group: 'Fingerprints', text: cert.fingerprintSHA1 },
        ...cert.extensions.map(({ name, oid, value, critical }) => ({
            label: name,
            text: value,
            group: 'Extensions',
            detail: `${oid}${critical ? ' · Critical' : ''}`,
        })),
    ];
}

async function certificateReport(text: string): Promise<Report> {
    const cert = await decodeCertificate(text);
    const summary = certificateStatus(cert);
    return { summary, file: 'certificate-report.txt', cards: certificateCards(cert, summary) };
}

function StatusPill({ status }: { status: string }) {
    return (
        <span
            className={cn(
                'rounded-full px-2 py-0.5 text-xs font-medium',
                status === 'Valid'
                    ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                    : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
            )}
        >
            {status}
        </span>
    );
}

/** The report's cards under their group headings. */
function CertificateSections({ cards }: { cards: ReportCard[] }) {
    const groups = [...new Set(cards.map((card) => card.group))];
    return (
        <div aria-live="polite" className="sec-cascade">
            {groups.map((group) => (
                <section key={group ?? 'report'}>
                    {group && (
                        <h3 className="sticky top-0 z-10 border-y border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 first:border-t-0 dark:border-white/10 dark:bg-zinc-800 dark:text-slate-300">
                            {group}
                        </h3>
                    )}
                    <div className={resultDividers}>
                        {cards
                            .filter((card) => card.group === group)
                            .map((card, index) => (
                                <ResultValue
                                    key={index}
                                    card={card}
                                    code={group === 'Fingerprints' || !group}
                                />
                            ))}
                    </div>
                </section>
            ))}
        </div>
    );
}

/** Chat: the decode endpoint's certificate, as the page shows it. */
export function CertificateChatView({ data }: ChatViewProps<Certificate & { status: string }>) {
    return (
        <ChatFrame>
            <div className="border-b border-slate-200 px-4 py-2 dark:border-white/10">
                <StatusPill status={data.status} />
            </div>
            <CertificateSections cards={certificateCards(data, data.status)} />
        </ChatFrame>
    );
}

/** PEM on the left, decoded as soon as a whole certificate is there; the report on the right. */
export default function CertificateTool({ operation }: { operation: Operation }) {
    const [text, setText] = useState('');
    const [importOpen, setImportOpen] = useState(false);
    const { clear, run, result, error } = operation;
    const complete = isLikelyPem(text);

    useEffect(() => {
        if (!complete) return;
        const timer = window.setTimeout(() => run(() => certificateReport(text)), 200);
        return () => window.clearTimeout(timer);
    }, [complete, run, text]);

    const changeText = (value: string) => {
        // The editor can report the same text again; clearing then would cancel the running decode
        if (value === text) return;
        clear();
        setText(value);
    };
    // Open in tool (AI Workspace) hands the PEM over
    useHandedInput(operation.initialInput, text, changeText);
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="PEM certificate"
                text={text}
                setText={changeText}
                placeholder={SAMPLE_HINT}
                onImport={() => setImportOpen(true)}
                onFileDrop={(file) => {
                    if (file.size > 5 * 1024 * 1024) {
                        toast.error('Choose a certificate smaller than 5 MB');
                        return;
                    }
                    void file
                        .text()
                        .then(changeText, () => toast.error('Could not read the certificate'));
                }}
            />
            <Panel
                fill
                title={result?.snapshot ? 'Saved report' : 'Certificate'}
                actions={
                    result && (
                        <>
                            {result.summary && !result.snapshot && (
                                <StatusPill status={result.summary} />
                            )}
                            <ResultActions
                                operation={operation}
                                copyLabel="certificate report"
                                filename="certificate-report.txt"
                            />
                        </>
                    )
                }
            >
                <Motion
                    motionKey={
                        operation.busy && !result ? 'busy' : error ? 'error' : reportKey(result)
                    }
                    className="flex min-h-0 flex-1 flex-col"
                >
                    {operation.busy && !result ? (
                        <WorkSkeleton kind="report" label="Reading the certificate…" />
                    ) : error ? (
                        <div className="p-4">
                            <ToolError message={error} />
                        </div>
                    ) : result ? (
                        <CertificateSections cards={result.cards} />
                    ) : (
                        <Empty
                            task="cert-decode"
                            title="The certificate's details will appear here"
                        >
                            {text.trim()
                                ? 'Waiting for a whole certificate, from BEGIN CERTIFICATE to END CERTIFICATE.'
                                : 'Paste, drop or import a PEM certificate on the left — subject, issuer, validity, fingerprints and extensions show up here.'}
                        </Empty>
                    )}
                </Motion>
            </Panel>
            <ImportDialog
                open={importOpen}
                onOpenChange={setImportOpen}
                title="Import certificate"
                into="the certificate input"
                accept=".pem,.crt,.cer,.txt,text/plain"
                onImport={changeText}
            />
        </div>
    );
}
