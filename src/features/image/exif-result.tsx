import {
    AlertCircleIcon,
    CheckmarkCircle02Icon,
    Delete02Icon,
    FileScriptIcon,
    Image01Icon,
    Location01Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useEffect, useState } from 'react';

import { DownloadButton } from '@/features/json/components/download-button';
import { SuccessBanner } from '@/features/json/components/result/stat-card';
import type { DownloadFormat } from '@/features/json/download/formats';
import { ToolError } from '@/features/security/components/security-results';
import { Empty, Motion, Panel } from '@/features/security/components/security-ui';
import { WorkSkeleton } from '@/features/security/components/skeletons';
import { ValueRows } from '@/features/utilities/components/kit';
import { saveFile } from '@/lib/download';

import { mapLink, type Metadata, readMetadata } from './exif';
import { type Picture, sizeLabel } from './image';
import { type Stripped, stripMetadata } from './metadata';

type Inspected =
    | { key: string; meta: Metadata | null; clean: Stripped | null; cleanError: string }
    | { key: string; error: string };

async function inspect(pic: Picture): Promise<Inspected> {
    const bytes = new Uint8Array(await (await fetch(pic.url)).arrayBuffer());
    let clean: Stripped | null = null;
    let cleanError = '';
    try {
        clean = stripMetadata(bytes);
    } catch (e) {
        cleanError = (e as Error).message;
    }
    return { key: pic.url, meta: await readMetadata(bytes), clean, cleanError };
}

/** EXIF: what the picture says about itself, and a copy without it (the same image bytes). */
export function ExifResult({ pic }: { pic: Picture | null }) {
    const [got, setGot] = useState<Inspected | null>(null);
    const key = pic?.url ?? '';
    useEffect(() => {
        if (!pic) return;
        let gone = false;
        inspect(pic).then(
            (r) => !gone && setGot(r),
            (e: Error) => !gone && setGot({ key: pic.url, error: e.message }),
        );
        return () => {
            gone = true;
        };
    }, [pic]);
    const now = got?.key === key ? got : null;
    const ok = now && 'meta' in now ? now : null;
    const ext = pic?.type.split('/')[1]?.replace('jpeg', 'jpg') ?? 'jpg';
    const name = pic?.name ?? 'image';
    const formats: DownloadFormat[] = [];
    if (ok?.clean && pic)
        formats.push({
            id: 'clean',
            group: 'Images',
            label: 'Without metadata',
            hint: 'The same picture, with only its metadata left out',
            icon: Image01Icon,
            file: `${name}-clean.${ext}`,
            isDefault: true,
            build: async () => ({
                data: new Blob([ok.clean!.bytes as Uint8Array<ArrayBuffer>], { type: pic.type }),
                mime: pic.type,
            }),
        });
    if (ok?.meta)
        formats.push({
            id: 'tags',
            group: 'Data',
            label: 'Tags (JSON)',
            hint: 'Every tag, by name',
            icon: FileScriptIcon,
            file: `${name}-metadata.json`,
            isDefault: !ok.clean,
            build: async () => ({
                data: JSON.stringify(
                    Object.fromEntries(ok.meta!.all.map((r) => [r.label, r.value])),
                    null,
                    2,
                ),
                mime: 'application/json',
            }),
        });
    const removed = ok?.clean?.removed ?? [];
    return (
        <Panel
            fill
            flush
            title="Metadata"
            actions={
                <DownloadButton
                    formats={formats}
                    disabled={!formats.length}
                    onPick={(f) =>
                        void f.build?.().then(({ data, mime }) => saveFile(data, f.file, mime))
                    }
                />
            }
        >
            <Motion
                motionKey={!pic ? 'empty' : !now ? 'busy' : 'error' in now ? 'error' : key}
                className="flex min-h-0 flex-1 flex-col overflow-auto"
            >
                {!pic ? (
                    <Empty task="image-exif" title="The picture’s metadata will appear here">
                        Drop, paste or choose a photo on the left: its camera, date, place and every
                        other tag, and a copy without them. It is never uploaded.
                    </Empty>
                ) : !now ? (
                    <WorkSkeleton kind="report" label="Reading the metadata…" />
                ) : 'error' in now ? (
                    <div className="p-4">
                        <ToolError message={now.error} />
                    </div>
                ) : (
                    <div className="grid content-start">
                        <div className="p-4">
                            {now.cleanError ? (
                                <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
                                    <HugeiconsIcon
                                        icon={AlertCircleIcon}
                                        size={16}
                                        className="mt-0.5 shrink-0"
                                    />
                                    <p>
                                        <span className="font-semibold">
                                            Shown, but not removed.
                                        </span>{' '}
                                        {now.cleanError}. Convert the picture to one of those first
                                        (Image tools → Convert): that leaves its metadata out too.
                                    </p>
                                </div>
                            ) : removed.length ? (
                                <SuccessBanner
                                    icon={Delete02Icon}
                                    title="Download saves a copy without its metadata"
                                    body={`Left out: ${removed.map((r) => `${r.name} (${sizeLabel(r.bytes)})`).join(', ')}. The image itself is copied as it is, so no quality is lost.`}
                                />
                            ) : (
                                <SuccessBanner
                                    icon={CheckmarkCircle02Icon}
                                    title="Nothing to remove"
                                    body="This picture carries no Exif, XMP, IPTC or text metadata."
                                />
                            )}
                        </div>
                        {now.meta && now.meta.summary.length > 0 && (
                            <section className="border-t border-slate-200 dark:border-white/10">
                                <ValueRows rows={now.meta.summary} />
                                {now.meta.gps && (
                                    <p className="border-t border-slate-200 px-4 py-3 text-sm dark:border-white/10">
                                        <a
                                            href={mapLink(now.meta.gps)}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex items-center gap-1.5 font-medium text-brand-700 hover:underline dark:text-brand-400"
                                        >
                                            <HugeiconsIcon icon={Location01Icon} size={14} />
                                            Open in OpenStreetMap
                                        </a>
                                        <span className="ml-2 text-slate-500 dark:text-slate-400">
                                            opens the map site in a new tab
                                        </span>
                                    </p>
                                )}
                            </section>
                        )}
                        {now.meta && (
                            <section className="border-t border-slate-200 dark:border-white/10">
                                <h3 className="flex h-10 items-center bg-slate-50 px-4 text-xs font-semibold text-slate-600 dark:bg-zinc-800/60 dark:text-slate-300">
                                    All tags · {now.meta.all.length}
                                </h3>
                                <ValueRows rows={now.meta.all} />
                            </section>
                        )}
                    </div>
                )}
            </Motion>
        </Panel>
    );
}
