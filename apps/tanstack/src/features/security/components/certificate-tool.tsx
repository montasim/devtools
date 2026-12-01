import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { decodeCertificate, isLikelyPem } from '@legacy/cert-decoder/utils/cert-parser';
import { ImportDialog } from '@/features/json/components/import-dialog';
import { cn } from '@/lib/utils';
import { ResultActions, ResultValue, resultDividers, ToolError } from './security-results';
import type { Operation, Report } from './security-workspace';
import { Empty, Motion, Panel, reportKey, SPLIT, TextPane } from './security-ui';
import { WorkSkeleton } from './skeletons';

/** Self-signed ECDSA certificate for www.example.com, valid until 2036 (its private key was discarded). */
const SAMPLE_PEM = `-----BEGIN CERTIFICATE-----
MIICqjCCAk+gAwIBAgIUYaX2PZ3HcmR84g/IH3yB5x6rtmEwCgYIKoZIzj0EAwIw
gYExCzAJBgNVBAYTAlVTMRMwEQYDVQQIDApDYWxpZm9ybmlhMRYwFAYDVQQHDA1T
YW4gRnJhbmNpc2NvMRUwEwYDVQQKDAxFeGFtcGxlIENvcnAxFDASBgNVBAsMC0Vu
Z2luZWVyaW5nMRgwFgYDVQQDDA93d3cuZXhhbXBsZS5jb20wHhcNMjYxMjAxMTQy
NjU4WhcNMzYxMTI4MTQyNjU4WjCBgTELMAkGA1UEBhMCVVMxEzARBgNVBAgMCkNh
bGlmb3JuaWExFjAUBgNVBAcMDVNhbiBGcmFuY2lzY28xFTATBgNVBAoMDEV4YW1w
bGUgQ29ycDEUMBIGA1UECwwLRW5naW5lZXJpbmcxGDAWBgNVBAMMD3d3dy5leGFt
cGxlLmNvbTBZMBMGByqGSM49AgEGCCqGSM49AwEHA0IABKqTHiypA2lnwAthOMpp
20R0EXJBYJ/8XfZukoFkHf7XfMUvyP6omjanDivOOrcMtijJX19FTdKSRg9aqiht
X+GjgaIwgZ8wHQYDVR0OBBYEFNKAQ2Uy+WPzq9QE0zT7Yp4/DFolMB8GA1UdIwQY
MBaAFNKAQ2Uy+WPzq9QE0zT7Yp4/DFolMA8GA1UdEwEB/wQFMAMBAf8wJwYDVR0R
BCAwHoIPd3d3LmV4YW1wbGUuY29tggtleGFtcGxlLmNvbTAOBgNVHQ8BAf8EBAMC
B4AwEwYDVR0lBAwwCgYIKwYBBQUHAwEwCgYIKoZIzj0EAwIDSQAwRgIhAP9mXX5m
rppHp4Zf4n7GDnqBt2+mALHA6Oiu2LZVkbwhAiEAqA+c9J2UA7a1Hx3Q2r5cLKWo
/mjA+0FcfX9ZAL/uva4=
-----END CERTIFICATE-----
`;

const SAMPLE_HINT =
    '-----BEGIN CERTIFICATE-----\nPaste or drop a PEM certificate\n-----END CERTIFICATE-----';

async function certificateReport(text: string): Promise<Report> {
    const cert = await decodeCertificate(text);
    const lines = (items: { label: string; value: string }[]) =>
        items.map(({ label, value }) => `${label}: ${value}`).join('\n');
    const summary = cert.isExpired
        ? 'Expired'
        : Date.parse(cert.notBefore) > Date.now()
          ? 'Not yet valid'
          : 'Valid';
    return {
        summary,
        file: 'certificate-report.txt',
        cards: [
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
        ],
    };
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
    const groups = result ? [...new Set(result.cards.map((card) => card.group))] : [];
    return (
        <div data-enter-group className={SPLIT}>
            <TextPane
                title="PEM certificate"
                text={text}
                setText={changeText}
                placeholder={SAMPLE_HINT}
                sample={() => changeText(SAMPLE_PEM)}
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
                                <span
                                    className={cn(
                                        'rounded-full px-2 py-0.5 text-xs font-medium',
                                        result.summary === 'Valid'
                                            ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/10 dark:text-brand-300'
                                            : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300',
                                    )}
                                >
                                    {result.summary}
                                </span>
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
                        <div aria-live="polite" className="sec-cascade">
                            {groups.map((group) => (
                                <section key={group ?? 'report'}>
                                    {group && (
                                        <h3 className="sticky top-0 z-10 border-y border-slate-200 bg-slate-50 px-4 py-1.5 text-xs font-semibold text-slate-600 first:border-t-0 dark:border-white/10 dark:bg-zinc-800 dark:text-slate-300">
                                            {group}
                                        </h3>
                                    )}
                                    <div className={resultDividers}>
                                        {result.cards
                                            .filter((card) => card.group === group)
                                            .map((card, index) => (
                                                <ResultValue
                                                    key={index}
                                                    card={card}
                                                    code={group === 'Fingerprints' || !group}
                                                    compact
                                                />
                                            ))}
                                    </div>
                                </section>
                            ))}
                        </div>
                    ) : (
                        <Empty
                            task="cert-decode"
                            onSample={() => changeText(SAMPLE_PEM)}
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
