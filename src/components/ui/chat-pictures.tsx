import { useMemo } from 'react';

import { useBlobUrls } from '@/hooks/use-blob-urls';
import { t } from '@/lib/language';

type ChatPicture = { name: string; blob: Blob; note: string };

const SHOWN = 6;

function ChatPictures({ pictures }: { pictures: ChatPicture[] }) {
    const shown = useMemo(() => pictures.slice(0, SHOWN), [pictures]);
    const blobs = useMemo(() => shown.map((picture) => picture.blob), [shown]);
    const urls = useBlobUrls(blobs);
    const one = shown.length === 1;
    return (
        <div data-slot="chat-pictures" className="grid gap-2">
            <div
                className={
                    one
                        ? 'grid justify-items-start'
                        : 'grid grid-cols-[repeat(auto-fill,minmax(120px,1fr))] gap-3'
                }
            >
                {shown.map((picture, index) => (
                    <figure key={picture.name + index} className="grid min-w-0 gap-1">
                        {urls[index] ? (
                            <img
                                src={urls[index]}
                                alt={picture.name}
                                className={
                                    one
                                        ? 'max-h-80 max-w-full rounded-lg border border-border bg-[repeating-conic-gradient(var(--border)_0_25%,transparent_0_50%)] bg-[length:16px_16px] object-contain'
                                        : 'h-24 w-full rounded-lg border border-border bg-[repeating-conic-gradient(var(--border)_0_25%,transparent_0_50%)] bg-[length:16px_16px] object-contain'
                                }
                            />
                        ) : null}
                        <figcaption className="truncate text-xs text-muted-foreground">
                            {picture.name} · {t(picture.note)}
                        </figcaption>
                    </figure>
                ))}
            </div>
            {pictures.length > SHOWN ? (
                <span className="text-xs text-muted-foreground">
                    {t('and')} {pictures.length - SHOWN} {t('more in the download')}
                </span>
            ) : null}
        </div>
    );
}

export { ChatPictures };
