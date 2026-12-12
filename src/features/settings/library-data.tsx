import { Download04Icon, Upload04Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useRef } from 'react';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { isTaskId } from '@/features/json/tasks/registry';
import type { RecentItem, SavedItem } from '@/features/library/model';
import { AI_PROVIDERS, ALL_PROVIDERS, type AiProvider } from '@/features/share/ai-prompt';
import { usePreference } from '@/features/utilities/preferences';
import { saveFile } from '@/lib/download';
import { useLibraryStore } from '@/stores/library-store';

type Item = SavedItem | RecentItem;

/** Items from an exported file, checked one by one: a known tool, text content, fresh ids. */
export function readExport(json: unknown): { saved: SavedItem[]; recent: RecentItem[] } {
    const data = (json ?? {}) as Record<string, unknown>;
    const all = [data.saved, data.recent, data.items].flatMap((l) => (Array.isArray(l) ? l : []));
    const saved: SavedItem[] = [];
    const recent: RecentItem[] = [];
    for (const raw of all as Record<string, unknown>[]) {
        if (!raw || typeof raw.content !== 'string' || !isTaskId(String(raw.task))) continue;
        const base = {
            id: crypto.randomUUID(),
            task: raw.task as SavedItem['task'],
            content: raw.content,
            contentB: typeof raw.contentB === 'string' ? raw.contentB : undefined,
            createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
        };
        if (typeof raw.title === 'string') saved.push({ ...base, title: raw.title.slice(0, 80) });
        else recent.push(base);
    }
    return { saved, recent };
}

/** Settings → Data and privacy → Library: how much is kept, Export, Import and Clear. */
export function LibraryData() {
    const saved = useLibraryStore((s) => s.saved);
    const recent = useLibraryStore((s) => s.recent);
    const setSaved = useLibraryStore((s) => s.setSaved);
    const setRecent = useLibraryStore((s) => s.setRecent);
    const picker = useRef<HTMLInputElement>(null);
    const count = saved.length + recent.length;

    async function importFile(file: File) {
        try {
            const got = readExport(JSON.parse(await file.text()));
            const n = got.saved.length + got.recent.length;
            if (!n) return toast.error('No Library items in that file');
            const key = (i: Item) => `${i.task}\n${i.content}`;
            setSaved((prev) => [
                ...got.saved.filter((i) => !prev.some((p) => key(p) === key(i))),
                ...prev,
            ]);
            setRecent((prev) => [
                ...got.recent.filter((i) => !prev.some((p) => key(p) === key(i))),
                ...prev,
            ]);
            toast.success(`${n} item${n === 1 ? '' : 's'} imported`);
        } catch {
            toast.error('That file isn’t a Library export');
        }
    }

    return (
        <span className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-subtle tabular-nums">
                {count} item{count === 1 ? '' : 's'}
            </span>
            <Button
                size="sm"
                disabled={!count}
                onClick={() =>
                    saveFile(
                        JSON.stringify(
                            { exported: new Date().toISOString(), saved, recent },
                            null,
                            2,
                        ),
                        'devtools-library.json',
                        'application/json',
                    )
                }
            >
                <HugeiconsIcon icon={Download04Icon} />
                Export
            </Button>
            <Button size="sm" onClick={() => picker.current?.click()}>
                <HugeiconsIcon icon={Upload04Icon} />
                Import
            </Button>
            <input
                ref={picker}
                type="file"
                accept="application/json,.json"
                hidden
                onChange={(e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (f) void importFile(f);
                }}
            />
            <Button
                size="sm"
                variant="danger-ghost"
                disabled={!count}
                onClick={() => {
                    if (
                        !window.confirm(
                            `Remove all ${count} saved and recent items from this browser? Shared links keep working. This can’t be undone.`,
                        )
                    )
                        return;
                    setSaved([]);
                    setRecent([]);
                    toast.success('Library cleared');
                }}
            >
                Clear…
            </Button>
        </span>
    );
}

/** Settings → AI workspace → Work with: which assistants Share and right-click menus offer. */
export function WorkWith() {
    const [ids, setIds] = usePreference<AiProvider[]>('settings.ai-providers', ALL_PROVIDERS);
    return (
        <span className="flex flex-wrap gap-4">
            {AI_PROVIDERS.map((p) => (
                <label key={p.id} className="flex items-center gap-2 text-sm text-ink">
                    <Checkbox
                        checked={ids.includes(p.id)}
                        onCheckedChange={(on) =>
                            setIds(on ? [...ids, p.id] : ids.filter((id) => id !== p.id))
                        }
                    />
                    {p.label}
                </label>
            ))}
        </span>
    );
}

// Self-check
if (import.meta.env?.DEV) {
    const got = readExport({
        items: [
            { task: 'format', content: '{}', title: 'A' },
            { task: 'nope', content: 'x' },
            { task: 'format', content: 3 },
            { task: 'format', content: '[]' },
        ],
    });
    console.assert(got.saved.length === 1 && got.recent.length === 1, 'readExport', got);
}
