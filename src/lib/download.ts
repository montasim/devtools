export function downloadBlob(name: string, blob: Blob) {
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
