import { splitRequest } from '@/lib/chat-request';
import { maskSecretText } from '@/lib/share-secrets';

export const MOST_SENT = 300;

const HIDDEN = '[hidden]';
const NAMED_SECRET =
    /\b((?:password|passcode|passphrase|pin|secret|token|api[\s_-]?key)\s*(?:is|=|:)\s*)\S+/gi;
const EMAIL = /[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+/g;
const LONG_CODE = /\b(?=[\w+/=.-]*\d)(?=[\w+/=.-]*[a-z])[\w+/=.-]{20,}/gi;
const LONG_NUMBER = /\b\d(?:[ -]?\d){8,}\b/g;

export const outgoingRequest = (text: string) =>
    maskSecretText(splitRequest(text).ask)
        .replace(NAMED_SECRET, `$1${HIDDEN}`)
        .replace(EMAIL, HIDDEN)
        .replace(LONG_CODE, HIDDEN)
        .replace(LONG_NUMBER, HIDDEN)
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, MOST_SENT);

export const fileKinds = (names: string[]) =>
    [
        ...new Set(
            names.flatMap((name) => /\.([a-z0-9]{1,8})$/i.exec(name)?.[1]?.toLowerCase() ?? []),
        ),
    ].slice(0, 5);

export const wantsOnline = (text: string) => outgoingRequest(text).replace(/\s/g, '').length >= 4;

console.assert(
    outgoingRequest('sort these lines:\nJane Doe\nJohn Roe') === 'sort these lines',
    'text under the request is never sent',
);
console.assert(
    outgoingRequest('uppercase "my private note"') === 'uppercase',
    'quoted text is never sent',
);
console.assert(
    !/hunter2|jane@|4111|eyJhb/.test(
        [
            'unlock my pdf, the password is hunter2',
            'check jane@example.com for me',
            'is 4111 1111 1111 1111 a real card',
            'read eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIn0',
        ]
            .map(outgoingRequest)
            .join(' '),
    ),
    'secrets, addresses and long numbers are hidden before a request is sent',
);
console.assert(
    fileKinds(['Jane passport.JPG', 'b.jpg', 'notes']).join() === 'jpg',
    'only the kinds of files are sent, never their names',
);
