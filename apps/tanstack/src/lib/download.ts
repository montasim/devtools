/** Save text or a Blob as a file in the browser. */
export function saveFile(data: string | Blob, filename: string, mime = 'application/octet-stream') {
    const blob = typeof data === 'string' ? new Blob([data], { type: mime }) : data;
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: filename });
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Make a user-typed name safe for every OS; the extension is kept separately. */
export const cleanFileName = (name: string) =>
    name
        .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '-')
        .replace(/^[\s.]+|[\s.]+$/g, '')
        .slice(0, 120);

export const fileExt = (name: string) => name.match(/\.(\w+)$/)?.[1] ?? 'txt';
export const fileBase = (name: string) => name.replace(/\.\w+$/, '');
