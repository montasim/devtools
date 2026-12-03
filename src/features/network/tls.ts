/* What an SSL/TLS check found, in words: trust errors, expiry and old protocol versions. Pure. */

const TRUST: Record<string, string> = {
    CERT_HAS_EXPIRED: 'The certificate has expired.',
    CERT_NOT_YET_VALID: 'The certificate isn’t valid yet.',
    DEPTH_ZERO_SELF_SIGNED_CERT: 'Self-signed: no trusted authority vouches for it.',
    SELF_SIGNED_CERT_IN_CHAIN: 'The chain ends at a root nobody trusts (self-signed).',
    UNABLE_TO_VERIFY_LEAF_SIGNATURE:
        'The chain is incomplete: the server doesn’t send the intermediate certificate.',
    UNABLE_TO_GET_ISSUER_CERT_LOCALLY:
        'The chain is incomplete, or its root isn’t trusted: the issuer couldn’t be found.',
    UNABLE_TO_GET_ISSUER_CERT: 'The issuer’s certificate couldn’t be found.',
    CERT_REVOKED: 'The certificate was revoked.',
    CERT_SIGNATURE_FAILURE: 'A signature in the chain doesn’t check out.',
    ERR_TLS_CERT_ALTNAME_INVALID: 'The certificate is for other names.',
};

/** A trust error code (CERT_HAS_EXPIRED…) in words; unknown codes are shown as they are. */
export const trustWords = (code: string) => (code ? (TRUST[code] ?? code) : '');

export type TlsLevel = 'good' | 'warn' | 'bad';

/** Green with 30 days or more left, amber under 30, red once expired. */
export const expiryLevel = (daysLeft: number): TlsLevel =>
    daysLeft < 0 ? 'bad' : daysLeft < 30 ? 'warn' : 'good';

export const expiryWords = (daysLeft: number) =>
    daysLeft < 0
        ? `Expired ${-daysLeft} day${daysLeft === -1 ? '' : 's'} ago`
        : daysLeft === 0
          ? 'Expires today'
          : `Expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`;

/** TLS 1.0 and 1.1 are retired (RFC 8996): accepting them is worth fixing. */
export const OLD_TLS = ['TLSv1', 'TLSv1.1'];
export const tlsLabel = (v: string) => v.replace('TLSv', 'TLS ').replace(/ 1$/, ' 1.0');
