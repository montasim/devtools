import QRCode from 'qrcode';
import { useEffect, useState } from 'react';

import { CopyChip } from '@/features/json/components/result/cards-view';
import type { AsnNode } from '@/features/security/asn1-inspector';
import { groupSecret } from '@/features/security/totp';
import { AsnTree } from '@/features/utilities/components/inspector-tools';

import type { ChatViewProps } from './types';

/**
 * Chat views for results that hold a secret (a TOTP secret, a short link's owner token, a decoded
 * key): chats stay in this browser, so they show it all, built from the pages' own parts.
 */

/** A QR code of the text, drawn in the browser. */
function Qr({ text, label }: { text: string; label: string }) {
    const [svg, setSvg] = useState('');
    useEffect(() => {
        let live = true;
        void QRCode.toString(text, { type: 'svg', margin: 1, errorCorrectionLevel: 'M' }).then(
            (s) => live && setSvg(s),
        );
        return () => {
            live = false;
        };
    }, [text]);
    return svg ? (
        <div
            role="img"
            aria-label={label}
            className="size-40 shrink-0 rounded-xl border border-slate-200 bg-white p-2 dark:border-white/10 [&_svg]:size-full"
            // The SVG comes from the qrcode package, made from our own text
            dangerouslySetInnerHTML={{ __html: svg }}
        />
    ) : (
        <span className="sk size-40 shrink-0 rounded-xl" />
    );
}

function Field({
    label,
    value,
    copy,
    mono = true,
}: {
    label: string;
    value: string;
    copy?: string;
    mono?: boolean;
}) {
    return (
        <div className="min-w-0">
            <dt className="mb-0.5 text-xs font-medium text-slate-500 dark:text-slate-400">
                {label}
            </dt>
            <dd className="flex items-center gap-2">
                <span className={mono ? 'font-mono text-sm break-all' : 'text-sm break-words'}>
                    {value}
                </span>
                {copy !== undefined && <CopyChip text={copy} what={label.toLowerCase()} iconOnly />}
            </dd>
        </div>
    );
}

const BOX =
    'flex flex-wrap items-start gap-4 rounded-lg border border-slate-200 bg-white p-3 dark:border-white/10 dark:bg-zinc-900';

/** TOTP setup: the QR code an authenticator app scans, the secret and its address. */
export function TotpSetupView({ data }: ChatViewProps<{ secret: string; uri: string }>) {
    return (
        <div className={BOX}>
            <Qr text={data.uri} label="QR code for an authenticator app" />
            <dl className="grid min-w-0 flex-1 basis-56 content-start gap-3">
                <Field label="Secret" value={groupSecret(data.secret)} copy={data.secret} />
                <Field label="Address" value={data.uri} copy={data.uri} />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    Scan the code with an authenticator app, or type the secret into it.
                </p>
            </dl>
        </div>
    );
}

/** A new short link: the link and its QR code, where it goes, and the token that stops it. */
export function ShortLinkView({
    data,
}: ChatViewProps<{
    url: string;
    destination: string;
    ownerToken: string;
    expiresAt: string | null;
}>) {
    return (
        <div className={BOX}>
            <Qr text={data.url} label="QR code of the short link" />
            <dl className="grid min-w-0 flex-1 basis-56 content-start gap-3">
                <Field label="Short link" value={data.url} copy={data.url} />
                <Field label="Goes to" value={data.destination} />
                <Field
                    label="Expires"
                    mono={false}
                    value={
                        data.expiresAt
                            ? new Date(data.expiresAt).toLocaleString(undefined, {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                              })
                            : 'Never'
                    }
                />
                <Field label="Owner token" value={data.ownerToken} copy={data.ownerToken} />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                    The owner token is the only way to stop the link: keep it.
                </p>
            </dl>
        </div>
    );
}

/** ASN.1: the page's tree of the structure. */
export function AsnView({ data }: ChatViewProps<{ nodes: AsnNode[] }>) {
    return (
        <div className="max-h-96 overflow-auto rounded-lg border border-slate-200 bg-white py-2 pr-3 dark:border-white/10 dark:bg-zinc-900">
            <AsnTree nodes={data.nodes} />
        </div>
    );
}
