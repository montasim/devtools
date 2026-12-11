import { useState } from 'react';

import { Input } from '@/components/ui/input';
import { inspectXml } from '@/features/json/engine/xml-inspect';
import type { TaskId } from '@/features/json/tasks/registry';
import { decodeAsnInput, parseAsn1, type AsnNode } from '@/features/security/asn1-inspector';
import {
    certificateFileToText,
    certificateSummaryJson,
    decodeCertificates,
} from '@/features/security/certificate-details';
import { BarSelect } from '@/features/security/components/security-ui';
import type { Operation } from '@/features/security/components/security-workspace';

import ConversionWorkspace from './conversion-workspace';

export function AsnTree({ nodes }: { nodes: AsnNode[] }) {
    return (
        <ul className="space-y-1 pl-3">
            {nodes.map((node) => (
                <li key={node.offset}>
                    <details>
                        <summary className="cursor-pointer break-words py-1 text-sm">
                            <strong>{node.name}</strong>{' '}
                            <span className="text-xs text-slate-500">
                                byte {node.offset} · {node.length} bytes
                            </span>
                            {node.value && (
                                <span className="ml-2 break-all font-mono text-xs">
                                    {node.value.slice(0, 80)}
                                </span>
                            )}
                        </summary>
                        <p className="ml-4 whitespace-pre-wrap break-all font-mono text-xs">
                            {node.tagClass} · tag {node.tag} · header {node.header} bytes
                            {node.hex && '\n' + node.hex}
                        </p>
                        {node.children.length > 0 && <AsnTree nodes={node.children} />}
                    </details>
                </li>
            ))}
        </ul>
    );
}

export default function InspectorTools({
    task,
    operation,
}: {
    task: TaskId;
    operation: Operation;
}) {
    const [expression, setExpression] = useState('');
    const [namespaces, setNamespaces] = useState('');
    const [format, setFormat] = useState<'pem' | 'hex' | 'base64'>('hex');
    const { clear } = operation;
    switch (task) {
        case 'xml-inspect':
            return (
                <ConversionWorkspace
                    task={task}
                    operation={operation}
                    inputLabel="XML"
                    resultLabel="XPath result"
                    placeholder="Paste XML"
                    actionLabel="Inspect"
                    settings={
                        <>
                            <label className="flex min-w-0 items-center gap-2 text-xs">
                                XPath
                                <Input
                                    className="h-8 w-40 min-w-0"
                                    value={expression}
                                    placeholder="e.g. //item"
                                    onChange={(event) => {
                                        setExpression(event.target.value);
                                        clear();
                                    }}
                                />
                            </label>
                            <label className="flex min-w-0 items-center gap-2 text-xs">
                                Namespaces
                                <textarea
                                    rows={1}
                                    className="w-36 rounded-md border p-1 font-mono"
                                    value={namespaces}
                                    placeholder="prefix=URI"
                                    onChange={(event) => {
                                        setNamespaces(event.target.value);
                                        clear();
                                    }}
                                />
                            </label>
                        </>
                    }
                    run={(input) => {
                        const result = inspectXml(input, expression, namespaces);
                        return {
                            cards: [
                                {
                                    label:
                                        result.kind === 'nodes'
                                            ? result.matches + ' matches'
                                            : 'XPath result',
                                    text: result.matches
                                        ? result.output || '(empty string)'
                                        : 'No matches. Check the path and namespace mappings.',
                                },
                            ],
                            text: result.output,
                            file: 'xpath-result.txt',
                        };
                    }}
                />
            );
        case 'cert-details':
            return (
                <ConversionWorkspace
                    task={task}
                    operation={operation}
                    inputLabel="Certificate or CSR"
                    resultLabel="Certificate report"
                    placeholder="Paste PEM or Base64 DER, or open a local file"
                    actionLabel="Decode"
                    accept=".pem,.cer,.crt,.der,.csr,.txt"
                    maxFileBytes={1_000_000}
                    run={async (input, file) => {
                        if (file && file.size > 1_000_000)
                            throw new Error('Choose a file smaller than 1 MB.');
                        const text = file
                            ? await certificateFileToText(new Uint8Array(await file.arrayBuffer()))
                            : input;
                        const result = await decodeCertificates(text);
                        const json = certificateSummaryJson(result);
                        return {
                            cards: [
                                ...result.certificates.map((cert, index) => ({
                                    label: 'Certificate ' + (index + 1),
                                    text:
                                        cert.subjectText +
                                        '\nIssuer: ' +
                                        cert.issuerText +
                                        '\nSHA-256: ' +
                                        cert.sha256,
                                })),
                                ...result.requests.map((request, index) => ({
                                    label: 'Certificate request ' + (index + 1),
                                    text:
                                        request.subjectText +
                                        '\nSignature: ' +
                                        (request.signatureValid === null
                                            ? 'Unavailable'
                                            : request.signatureValid
                                              ? 'Verified'
                                              : 'Invalid'),
                                })),
                                ...(result.chain
                                    ? [
                                          {
                                              label: 'Chain links',
                                              text:
                                                  result.chain.message +
                                                  '\n' +
                                                  result.chain.links
                                                      .map(
                                                          (link) =>
                                                              link.from +
                                                              1 +
                                                              ' → ' +
                                                              (link.to + 1) +
                                                              ': ' +
                                                              (link.signatureValid === true
                                                                  ? 'Verified'
                                                                  : link.signatureValid === false
                                                                    ? 'Invalid signature'
                                                                    : 'Unavailable'),
                                                      )
                                                      .join('\n') +
                                                  '\nTrust and revocation are outside this report.',
                                          },
                                      ]
                                    : []),
                                ...result.notes.map((text, index) => ({
                                    label: 'Note ' + (index + 1),
                                    text,
                                })),
                                { label: 'Details', text: json },
                            ],
                            text: json,
                            file: 'certificate-details.json',
                        };
                    }}
                />
            );
        default:
            return (
                <ConversionWorkspace
                    task={task}
                    operation={operation}
                    inputLabel="ASN.1 input"
                    resultLabel="ASN.1 structure"
                    placeholder="Paste encoded data or open a DER file"
                    actionLabel="Inspect"
                    accept=".der,.cer,.bin"
                    maxFileBytes={2_000_000}
                    settings={
                        <BarSelect
                            label="Format"
                            value={format}
                            options={[
                                { value: 'hex', label: 'Hex' },
                                { value: 'pem', label: 'PEM' },
                                { value: 'base64', label: 'Base64' },
                            ]}
                            onChange={(value) => {
                                setFormat(value);
                                clear();
                            }}
                        />
                    }
                    run={async (input, file) => {
                        if (file && file.size > 2_000_000)
                            throw new Error('Choose a file smaller than 2 MB.');
                        const nodes = parseAsn1(
                            file
                                ? new Uint8Array(await file.arrayBuffer())
                                : decodeAsnInput(input, format),
                        );
                        if (!nodes.length) throw new Error('The input contains no ASN.1 elements.');
                        const text = JSON.stringify(nodes, null, 2);
                        return {
                            cards: [{ label: 'ASN.1 structure', text }],
                            text,
                            file: 'asn1-structure.json',
                        };
                    }}
                    render={(report) => (
                        <div className="sec-cascade p-3">
                            <AsnTree nodes={JSON.parse(report.text ?? '[]') as AsnNode[]} />
                        </div>
                    )}
                />
            );
    }
}
