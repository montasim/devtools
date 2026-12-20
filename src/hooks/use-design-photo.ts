import { useEffect, useState } from 'react';

import { useOpenedFiles } from '@/hooks/use-opened-files';
import { FILE_LIMITS } from '@/lib/file-limits';
import type { Photo } from '@/lib/social-design';

const MOST_BYTES = 30 * 1024 * 1024;

type Read = { file: File; photo?: Photo; problem?: { title: string; detail: string } };

async function readPhoto(file: File): Promise<Read> {
    if (file.size > MOST_BYTES)
        return {
            file,
            problem: {
                title: 'This photo is too big',
                detail: `${FILE_LIMITS.image}. Make it smaller in Image compressor, then add it again.`,
            },
        };
    if (file.type && !file.type.startsWith('image/'))
        return {
            file,
            problem: {
                title: 'This isn’t a photo',
                detail: `${file.name} isn’t an image. Add a JPG, PNG, WebP or GIF.`,
            },
        };
    try {
        const image = await createImageBitmap(file);
        return { file, photo: { image, width: image.width, height: image.height } };
    } catch {
        return {
            file,
            problem: {
                title: 'This photo can’t be opened',
                detail: `${file.name} can’t be read by this browser. Save it as JPG or PNG and add it again.`,
            },
        };
    }
}

export function useDesignPhoto(tool: string) {
    const file = useOpenedFiles(tool)[0];
    const [read, setRead] = useState<Read>();
    useEffect(() => {
        if (!file) return;
        let current = true;
        void readPhoto(file).then((next) => (current ? setRead(next) : undefined));
        return () => {
            current = false;
        };
    }, [file]);
    const mine = file && read?.file === file ? read : undefined;
    return { file, photo: mine?.photo, problem: mine?.problem, reading: Boolean(file && !mine) };
}
