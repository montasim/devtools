import { useDriveAccount } from '@/stores/drive-account';

const CLIENT_ID: string = import.meta.env.VITE_GOOGLE_CLIENT_ID ?? '';
const SCRIPT = 'https://accounts.google.com/gsi/client';
const SCOPE = 'https://www.googleapis.com/auth/drive.file';
const FILES = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const ABOUT = 'https://www.googleapis.com/drive/v3/about?fields=user(displayName,emailAddress)';
const FOLDER_NAME = 'DevTools';
const FOLDER_TYPE = 'application/vnd.google-apps.folder';
const FOLDER_MARK = { devtools: 'folder' };
const OUR_FOLDER = `mimeType='${FOLDER_TYPE}' and appProperties has { key='devtools' and value='folder' } and 'me' in owners and trashed=false`;
const WANTED = 'fields=id,webViewLink';
const SMALL = 5_000_000;
const EARLY_MS = 60_000;

type Token = { access_token?: string; expires_in?: number; scope?: string; error?: string };
type TokenClient = { requestAccessToken: () => void };
type Google = {
    accounts: {
        oauth2: {
            initTokenClient: (config: {
                client_id: string;
                scope: string;
                prompt: string;
                login_hint?: string;
                callback: (token: Token) => void;
                error_callback: (error: { type: string }) => void;
            }) => TokenClient;
            revoke: (token: string, done: (answer: { successful: boolean }) => void) => void;
        };
    };
};
type Answer = { status: number; body: string; location: string | null };
type Send = {
    method: 'GET' | 'POST' | 'PUT' | 'DELETE';
    url: string;
    token?: string;
    type?: string;
    body?: Blob | string;
    headers?: Record<string, string>;
    progress?: (done: number) => void;
    signal?: AbortSignal;
};

type DriveAccess = { token: string; folderId: string };

export type DriveFile = { id: string; url: string; permission?: string };

export const canUseDrive = Boolean(CLIENT_ID);

const google = () => (globalThis as { google?: Google }).google;

let script: Promise<void> | undefined;

export const prepareDrive = () =>
    (script ??= new Promise<void>((resolve, reject) => {
        const tag = document.createElement('script');
        tag.src = SCRIPT;
        tag.onload = () => resolve();
        tag.onerror = () => {
            tag.remove();
            script = undefined;
            reject(new Error(unreachable()));
        };
        document.head.append(tag);
    }));

export const unreachable = (offline = globalThis.navigator?.onLine === false) =>
    offline
        ? 'The internet connection dropped. Check it and try again.'
        : 'Google couldn’t be reached. A content blocker may be stopping it. Try again in a few minutes.';

const SIGN_IN: Record<string, string> = {
    popup_closed: 'The Google window was closed, so nothing changed.',
    popup_failed_to_open:
        'Your browser blocked the Google window. Allow pop-ups for this site and try again.',
    access_denied: 'Google Drive access wasn’t allowed, so nothing changed.',
};
const NO_SIGN_IN = 'Google sign-in didn’t work. Try again.';

type Folder = { id: string; webViewLink: string };

let held: { token: string; until: number } | undefined;
let folder: Folder | undefined;
let whose = '';

export function askAccess() {
    return new Promise<string>((resolve, reject) => {
        if (held && held.until > Date.now()) return resolve(held.token);
        const fail = (reason = '') => reject(new Error(SIGN_IN[reason] ?? NO_SIGN_IN));
        const oauth = google()?.accounts.oauth2;
        if (!oauth) return fail();
        const email = useDriveAccount.getState().account?.email;
        oauth
            .initTokenClient({
                client_id: CLIENT_ID,
                scope: SCOPE,
                prompt: email ? '' : 'select_account',
                login_hint: email,
                callback: ({ access_token, expires_in = 0, scope = '', error }) => {
                    if (error || !access_token) return fail(error);
                    if (!scope.split(' ').includes(SCOPE)) return fail('access_denied');
                    held = {
                        token: access_token,
                        until: Date.now() + expires_in * 1000 - EARLY_MS,
                    };
                    resolve(access_token);
                },
                error_callback: ({ type }) => fail(type),
            })
            .requestAccessToken();
    });
}

export function driveProblem(status: number, body: string) {
    if (status === 401) return 'Google needs you to sign in again. Try once more.';
    if (/storageQuotaExceeded/.test(body))
        return 'Your Google Drive is full. Free up some space and try again.';
    if (status === 429 || /rateLimitExceeded/i.test(body))
        return 'Google Drive is busy. Try again in a few minutes.';
    return 'Google Drive couldn’t do that. Try again in a few minutes.';
}

const send = ({ method, url, token, type, body, headers = {}, progress, signal }: Send) =>
    new Promise<Answer>((resolve, reject) => {
        const request = new XMLHttpRequest();
        const cancelled = () => reject(new DOMException('Cancelled', 'AbortError'));
        if (signal?.aborted) return cancelled();
        const stop = () => request.abort();
        request.open(method, url);
        if (token) request.setRequestHeader('Authorization', `Bearer ${token}`);
        if (type) request.setRequestHeader('Content-Type', type);
        for (const [name, value] of Object.entries(headers)) request.setRequestHeader(name, value);
        if (progress) request.upload.onprogress = (event) => progress(event.loaded);
        request.onload = () =>
            resolve({
                status: request.status,
                body: request.responseText,
                location: request.getResponseHeader('Location'),
            });
        request.onerror = () => reject(new Error(unreachable()));
        request.onabort = cancelled;
        request.onloadend = () => signal?.removeEventListener('abort', stop);
        signal?.addEventListener('abort', stop, { once: true });
        request.send(body);
    });

const isDone = ({ status }: Answer) => status >= 200 && status < 300;

async function ask(request: Send) {
    const answer = await send(request);
    if (answer.status === 401) held = undefined;
    if (!isDone(answer)) throw new Error(driveProblem(answer.status, answer.body));
    return answer;
}

const JSON_TYPE = 'application/json; charset=UTF-8';

async function openFolder(token: string, signal?: AbortSignal) {
    if (folder) {
        const kept = await send({
            method: 'GET',
            url: `${FILES}/${folder.id}?fields=trashed`,
            token,
            signal,
        });
        if (isDone(kept) && !(JSON.parse(kept.body) as { trashed?: boolean }).trashed)
            return folder;
    }
    const found = await ask({
        method: 'GET',
        url: `${FILES}?q=${encodeURIComponent(OUR_FOLDER)}&orderBy=createdTime&fields=files(id,webViewLink)`,
        token,
        signal,
    });
    const [first] = (JSON.parse(found.body) as { files: Folder[] }).files;
    if (first) return (folder = first);
    const made = await ask({
        method: 'POST',
        url: `${FILES}?${WANTED}`,
        token,
        type: JSON_TYPE,
        body: JSON.stringify({
            name: FOLDER_NAME,
            mimeType: FOLDER_TYPE,
            appProperties: FOLDER_MARK,
        }),
    });
    return (folder = JSON.parse(made.body) as Folder);
}

async function personOf(token: string, signal?: AbortSignal) {
    const { account } = useDriveAccount.getState();
    if (account && whose === token) return account;
    const { body } = await ask({ method: 'GET', url: ABOUT, token, signal });
    const { user } = JSON.parse(body) as { user: { displayName: string; emailAddress: string } };
    whose = token;
    return { name: user.displayName, email: user.emailAddress };
}

export async function connectDrive(signal?: AbortSignal) {
    const token = await askAccess();
    signal?.throwIfAborted();
    const [{ name, email }, { id, webViewLink }] = await Promise.all([
        personOf(token, signal),
        openFolder(token, signal),
    ]);
    useDriveAccount.setState({ account: { name, email, folderUrl: webViewLink } });
    return { token, folderId: id };
}

export async function disconnectDrive() {
    const removed = await prepareDrive()
        .then(askAccess)
        .then(
            (token) =>
                new Promise<boolean>((resolve) => {
                    const oauth = google()?.accounts.oauth2;
                    if (!oauth) return resolve(false);
                    oauth.revoke(token, ({ successful }) => resolve(successful));
                }),
        )
        .catch(() => false);
    held = undefined;
    folder = undefined;
    whose = '';
    useDriveAccount.setState({ account: null });
    return removed;
}

const aboutFile = (file: File, folderId: string) =>
    JSON.stringify({ name: file.name, parents: [folderId] });

export function smallUpload(file: File, folderId: string, boundary: string) {
    const type = file.type || 'application/octet-stream';
    const about = aboutFile(file, folderId);
    return new Blob([
        `--${boundary}\r\nContent-Type: ${JSON_TYPE}\r\n\r\n${about}\r\n--${boundary}\r\nContent-Type: ${type}\r\n\r\n`,
        file,
        `\r\n--${boundary}--`,
    ]);
}

async function upload(
    file: File,
    { token, folderId }: DriveAccess,
    progress: (done: number, total: number) => void,
    signal: AbortSignal,
) {
    const report = (done: number) => progress(Math.min(done, file.size), file.size);
    if (file.size <= SMALL) {
        const boundary = crypto.randomUUID();
        return ask({
            method: 'POST',
            url: `${UPLOAD}?uploadType=multipart&${WANTED}`,
            token,
            type: `multipart/related; boundary=${boundary}`,
            body: smallUpload(file, folderId, boundary),
            progress: report,
            signal,
        });
    }
    const type = file.type || 'application/octet-stream';
    const { location } = await ask({
        method: 'POST',
        url: `${UPLOAD}?uploadType=resumable&${WANTED}`,
        token,
        type: JSON_TYPE,
        headers: {
            'X-Upload-Content-Type': type,
            'X-Upload-Content-Length': String(file.size),
        },
        body: aboutFile(file, folderId),
        signal,
    });
    if (!location) throw new Error(driveProblem(0, ''));
    return ask({ method: 'PUT', url: location, type, body: file, progress: report, signal });
}

export async function shareInDrive(
    file: File,
    access: DriveAccess,
    progress: (done: number, total: number) => void,
    signal: AbortSignal,
    onlyYou = false,
): Promise<DriveFile> {
    const made = JSON.parse((await upload(file, access, progress, signal)).body) as {
        id: string;
        webViewLink: string;
    };
    if (onlyYou) return { id: made.id, url: made.webViewLink };
    const opened = await send({
        method: 'POST',
        url: `${FILES}/${made.id}/permissions`,
        token: access.token,
        type: JSON_TYPE,
        body: JSON.stringify({ role: 'reader', type: 'anyone' }),
    }).catch(() => undefined);
    const permission =
        opened && isDone(opened) ? (JSON.parse(opened.body) as { id: string }).id : undefined;
    return { id: made.id, url: made.webViewLink, permission };
}

export async function stopInDrive({ id, permission }: DriveFile) {
    if (!permission) return;
    await ask({
        method: 'DELETE',
        url: `${FILES}/${id}/permissions/${permission}`,
        token: await askAccess(),
    });
}

console.assert(
    driveProblem(403, '{"reason":"storageQuotaExceeded"}').includes('full') &&
        driveProblem(403, '{"reason":"userRateLimitExceeded"}').includes('busy') &&
        driveProblem(401, '').includes('sign in') &&
        unreachable(true).includes('connection'),
    'each Google Drive problem has its own plain reason',
);
