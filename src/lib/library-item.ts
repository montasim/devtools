import { dateLocale } from '@/lib/language';
import type { LibraryItem } from '@/components/app-pages/library-data';
import { isSecretField } from '@/lib/tool-settings';
import { withoutOtherHeaders } from '@/lib/webhook-headers';

type Values = Record<string, string | number | boolean>;

const KEPT_LINES = 2000;

type Names = Record<string, string>;

function draftValues(draft: string): [string, unknown][] {
    try {
        const { values, items } = JSON.parse(draft) as {
            values?: Record<string, unknown>;
            items?: { cells?: Record<string, unknown> }[];
        };
        return [
            ...Object.entries(values ?? {}),
            ...(items ?? []).flatMap((item) => Object.entries(item.cells ?? {})),
        ];
    } catch {
        return [];
    }
}

const shown = (values: Values, names: Names) =>
    Object.entries(values)
        .flatMap(([key, value]): [string, unknown][] =>
            key === 'draft' && typeof value === 'string' ? draftValues(value) : [[key, value]],
        )
        .filter(
            ([key, value]) =>
                value !== '' && key !== 'started' && !isSecretField({ key, l: key, k: '' }),
        )
        .map(([key, value]) => `${names[key] ?? key}: ${String(value)}`);

const kept = (values: Values) =>
    Object.fromEntries(
        Object.entries(values).filter(([key]) => !isSecretField({ key, l: key, k: '' })),
    );

export function libraryItemFor(
    tool: string,
    file: string | undefined,
    typed: Values,
    now: Date,
    result?: { toolId?: string; lines?: string[]; keep?: boolean },
    names: Names = {},
) {
    const values = result?.toolId ? withoutOtherHeaders(result.toolId, typed) : typed;
    const lines = result?.lines ?? shown(values, names);
    const time = now.toLocaleTimeString(dateLocale(), { hour: '2-digit', minute: '2-digit' });
    const bytes = new TextEncoder().encode(lines.join('\n')).length;
    const item: LibraryItem = {
        title:
            file ??
            `${tool} · ${now.toLocaleDateString(dateLocale(), { day: 'numeric', month: 'short' })} ${time}`,
        tool,
        detail: lines.length ? lines.slice(0, 3).join(' · ') : 'Default settings',
        day: 'Today',
        time,
        size: `${Math.max(0.1, bytes / 1024).toFixed(1)} KB`,
        kind: 'code',
        at: now.getTime(),
        preview: lines.length ? lines.slice(0, 8) : [`${tool} with its default settings`],
        ...(result?.toolId
            ? {
                  reopen: {
                      toolId: result.toolId,
                      values: kept(values),
                      ...(result.keep ? { lines: lines.slice(0, KEPT_LINES) } : {}),
                  },
              }
            : {}),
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
console.assert(
    !(
        'password' in
        (libraryItemFor('x', undefined, { text: 'a', password: 'p' }, new Date(), {
            toolId: 'x',
            lines: ['A'],
        }).reopen?.values ?? {})
    ),
    'secrets never reach a reopened item',
);
console.assert(
    libraryItemFor(
        'Invoice',
        undefined,
        { draft: '{"values":{"number":"A1"},"items":[{"cells":{"price":"5"}}]}', started: true },
        new Date(),
        { toolId: 'invoice-generator' },
        { number: 'Invoice number' },
    ).preview.join() === 'Invoice number: A1,price: 5',
    'a draft reads as its fields',
);
