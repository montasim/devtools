import tls from 'node:tls';

import { parseIp } from '@/lib/ip';
import { tlsPortAllowed } from '@/lib/net-ports';
import { nameText, readCertificate } from '@/lib/x509';
import {
    netProblem,
    NET_TIMEOUT_MS,
    pinnedLookup,
    publicAddresses,
} from '@/server/net-fetch.server';
import { ToolError } from '@/tools/define';
import type { TlsCertificate, TlsReport } from '@/tools/dev-net/caller';

const VERSIONS = [
    ['TLS 1.3', 'TLSv1.3'],
    ['TLS 1.2', 'TLSv1.2'],
    ['TLS 1.1', 'TLSv1.1'],
    ['TLS 1.0', 'TLSv1'],
] as const;

const LEGACY = { ciphers: 'DEFAULT@SECLEVEL=0' };

const staples = new WeakSet<tls.TLSSocket>();

type Connect = (more: tls.ConnectionOptions) => Promise<tls.TLSSocket>;

function connector(host: string, port: number, lookup: tls.ConnectionOptions['lookup']): Connect {
    return (more) =>
        new Promise((resolve, reject) => {
            const socket = tls.connect({
                host,
                port,
                lookup,
                servername: parseIp(host) ? '' : host,
                rejectUnauthorized: false,
                ...more,
            });
            socket.setTimeout(10_000, () =>
                socket.destroy(Object.assign(new Error(), { code: 'ETIMEDOUT' })),
            );
            socket.once('OCSPResponse', (response: Buffer | null) => {
                if (response?.length) staples.add(socket);
            });
            socket.once('secureConnect', () => resolve(socket));
            socket.on('error', reject);
        });
}

async function certificateOf(raw: Buffer): Promise<TlsCertificate> {
    const cert = await readCertificate(new Uint8Array(raw), Date.now());
    return {
        subject: nameText(cert.subject),
        issuer: nameText(cert.issuer),
        names: cert.subjectAltNames,
        from: cert.notBefore,
        to: cert.notAfter,
        serial: cert.serialNumber,
        sha256: cert.sha256,
        signature: cert.signatureAlgorithm,
        key: cert.publicKey,
    };
}

function rawChain(socket: tls.TLSSocket) {
    const chain: Buffer[] = [];
    let at: tls.DetailedPeerCertificate | undefined = socket.getPeerCertificate(true);
    while (at?.raw && !chain.some((raw) => raw.equals(at?.raw ?? Buffer.alloc(0)))) {
        chain.push(at.raw);
        at = at.issuerCertificate;
    }
    return chain;
}

export async function checkTls(host: string, port: number): Promise<TlsReport> {
    if (!tlsPortAllowed(port))
        throw new ToolError(
            `Port ${port} is blocked`,
            'It belongs to a service that doesn’t start with TLS. Try 443.',
        );
    const signal = AbortSignal.timeout(NET_TIMEOUT_MS);
    const addresses = await publicAddresses(host, signal);
    const connect = connector(host, port, pinnedLookup(addresses));
    const main = { requestOCSP: true };
    try {
        const socket = await connect(main).catch((error: { code?: string }) => {
            if (!/ERR_SSL|EPROTO/.test(error.code ?? '') || /WRONG_VERSION/.test(error.code ?? ''))
                throw error;
            return connect({ ...main, ...LEGACY, minVersion: 'TLSv1' });
        });
        const stapled = staples.has(socket);
        const names = tls.checkServerIdentity(host, socket.getPeerCertificate());
        const problem = String(
            socket.authorizationError ?? (names ? 'ERR_TLS_CERT_ALTNAME_INVALID' : ''),
        );
        const chain = await Promise.all(rawChain(socket).map(certificateOf));
        const protocol = socket.getProtocol() ?? '';
        const cipher = socket.getCipher().standardName;
        const address = socket.remoteAddress ?? '';
        socket.destroy();
        const versions = await Promise.all(
            VERSIONS.map(async ([name, version]) => {
                try {
                    const probe = await connect({
                        minVersion: version,
                        maxVersion: version,
                        ...LEGACY,
                    });
                    probe.destroy();
                    return { name, accepted: true };
                } catch {
                    return { name, accepted: false };
                }
            }),
        );
        return {
            address,
            trusted: !problem,
            problem,
            protocol,
            cipher,
            stapled,
            chain,
            versions,
        };
    } catch (error) {
        throw netProblem(error, `${host}:${port}`);
    }
}
