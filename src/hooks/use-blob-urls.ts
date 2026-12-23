import { useEffect, useMemo, useState } from 'react';

const NONE: string[] = [];

export function useBlobUrls(blobs: Blob[]) {
    const [made, setMade] = useState<{ blobs: Blob[]; urls: string[] }>();
    useEffect(() => {
        const urls = blobs.map((blob) => URL.createObjectURL(blob));
        let live = true;
        queueMicrotask(() => {
            if (live) setMade({ blobs, urls });
        });
        return () => {
            live = false;
            urls.forEach((url) => setTimeout(() => URL.revokeObjectURL(url), 1000));
        };
    }, [blobs]);
    return useMemo(() => (made ? made.urls : NONE), [made]);
}
