import { useEffect, useState } from 'react';

import { openPicture } from '@/tools/images/index';
import type { MadeFile } from '@/tools/images/report';

export function useSourcePicture(file: File | undefined, needed: boolean) {
    const [opened, setOpened] = useState<{ file: File; picture: MadeFile }>();
    useEffect(() => {
        if (!file || !needed) return;
        const controller = new AbortController();
        openPicture(file, { signal: controller.signal, progress: () => undefined }).then(
            (picture) => {
                if (!controller.signal.aborted) setOpened({ file, picture });
            },
            () => undefined,
        );
        return () => controller.abort();
    }, [file, needed]);
    return opened && opened.file === file ? opened.picture : undefined;
}
