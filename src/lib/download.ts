const CATCH_LIMIT_MS = 30_000;

type Catcher = { files: File[]; done: () => void };

let catcher: Catcher | undefined;

export async function catchDownloads(make: () => unknown) {
    const files: File[] = [];
    let done: () => void = () => undefined;
    const arrived = new Promise<void>((resolve) => (done = resolve));
    const limit = setTimeout(done, CATCH_LIMIT_MS);
    catcher = { files, done };
    try {
        if ((await make()) !== false && !files.length) await arrived;
        return files;
    } finally {
        clearTimeout(limit);
        catcher = undefined;
    }
}

export function downloadBlob(name: string, blob: Blob) {
    if (catcher) {
        catcher.files.push(new File([blob], name, { type: blob.type }));
        catcher.done();
        return;
    }
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = name;
    anchor.click();
    URL.revokeObjectURL(url);
}

export function downloadText(name: string, text: string, type = 'text/plain') {
    downloadBlob(name, new Blob([text], { type: `${type};charset=utf-8` }));
}

const GMAIL_BODY_LIMIT = 1800;

export function gmailDraftUrl(subject: string, body: string) {
    const text =
        body.length > GMAIL_BODY_LIMIT
            ? `${body.slice(0, GMAIL_BODY_LIMIT)}\n\n… (shortened; download the file for the rest)`
            : body;
    const params = new URLSearchParams({ view: 'cm', fs: '1', su: subject, body: text });
    return `https://mail.google.com/mail/?${params.toString()}`;
}

export function openGmailDraft(subject: string, body: string) {
    window.open(gmailDraftUrl(subject, body), '_blank', 'noopener');
}

console.assert(
    gmailDraftUrl('Hi', 'a b').endsWith('su=Hi&body=a+b'),
    'Gmail drafts carry the subject and body',
);

export function printDocument(html: string) {
    if (catcher) {
        catcher.done();
        return;
    }
    const frame = document.createElement('iframe');
    frame.setAttribute('aria-hidden', 'true');
    frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
    frame.srcdoc = html;
    frame.addEventListener('load', () => {
        frame.contentWindow?.focus();
        frame.contentWindow?.print();
        window.setTimeout(() => frame.remove(), 60_000);
    });
    document.body.append(frame);
}
