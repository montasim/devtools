import type { LibraryItem } from '@/components/app-pages/library-data';
import { isSecretField } from '@/lib/tool-settings';

type Values = Record<string, string | number | boolean>;

const shown = (values: Values) =>
    Object.entries(values)
        .filter(([key, value]) => value !== '' && !isSecretField({ key, l: key, k: '' }))
        .map(([key, value]) => `${key}: ${String(value)}`);

export function libraryItemFor(tool: string, file: string | undefined, values: Values, now: Date) {
    const lines = shown(values);
    const time = now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const bytes = new TextEncoder().encode(lines.join('\n')).length;
    const item: LibraryItem = {
        title:
            file ??
            `${tool} · ${now.toLocaleDateString([], { day: 'numeric', month: 'short' })} ${time}`,
        tool,
        detail: lines.length ? lines.slice(0, 3).join(' · ') : 'Default settings',
        day: 'Today',
        time,
        size: `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`,
        kind: 'code',
        preview: lines.length ? lines.slice(0, 8) : [`${tool} with its default settings`],
    };
    return item;
}

const probe = libraryItemFor(
    'Hash generator',
    'notes.txt',
    { algorithm: 'SHA-256', password: 'x', apiKey: 'y' },
    new Date(2026, 0, 2, 9, 5),
);
console.assert(probe.title === 'notes.txt', 'a file names the item');
console.assert(probe.preview.join() === 'algorithm: SHA-256', 'secrets never reach a saved item');
