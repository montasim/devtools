import { useEffect, useState } from 'react';

import { settingOf } from '@/components/page-types/pdf-run';
import { useOpenedFiles } from '@/hooks/use-opened-files';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { asciiArt, base64Lines, type Pixels } from '@/lib/image-text';

const MOST_SIDE = 400;

async function readPixels(file: File): Promise<Pixels> {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MOST_SIDE / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = new OffscreenCanvas(width, height);
    const context = canvas.getContext('2d');
    if (!context) throw new Error('No canvas');
    context.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    return context.getImageData(0, 0, width, height);
}

export function useImageText(mode: 'ascii' | 'base64') {
    const identity = useToolIdentity();
    const values = useToolValues();
    const opened = useOpenedFiles(identity?.id ?? 'image-to-ascii-art')[0];
    const [read, setRead] = useState<{ file: File; pixels: Pixels | null }>();
    useEffect(() => {
        if (!opened || mode !== 'ascii') return;
        let current = true;
        void readPixels(opened).then(
            (pixels) => current && setRead({ file: opened, pixels }),
            () => current && setRead({ file: opened, pixels: null }),
        );
        return () => {
            current = false;
        };
    }, [opened, mode]);
    const setting = (key: string, fallback: string) => String(settingOf(values, key) ?? fallback);
    if (mode === 'base64') {
        const output = setting('b64Output', 'Base64');
        return {
            lines: base64Lines(output),
            status: `${output} · ${output === 'Data URL' ? '4.3 MB' : '4.3 MB without the prefix'}`,
        };
    }
    const columns = Number.parseInt(setting('columns', '80'), 10) || 80;
    const style = setting('mode', 'Plain ASCII');
    const invert = settingOf(values, 'invert') === true;
    const mine = opened && read?.file === opened ? read : undefined;
    if (opened && !mine) return { lines: [], status: opened.name };
    if (mine && !mine.pixels)
        return {
            lines: ['This file isn’t an image we can open. Save it as JPG or PNG and try again.'],
            status: 'Can’t read this image',
        };
    const lines = asciiArt(columns, style, invert, mine?.pixels ?? undefined);
    const bytes = lines.reduce((sum, line) => sum + new Blob([line]).size + 1, 0);
    return {
        lines,
        status: `${style} · ${columns} columns · ${lines.length} rows · ${bytes.toLocaleString('en-GB')} B${invert ? ' · inverted' : ''}`,
    };
}
