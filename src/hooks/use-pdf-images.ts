import { useEffect, useState } from 'react';

import {
    findPdfImages,
    problemOf,
    type PdfImagesFound,
    type PdfImagesProblem,
} from '@/lib/pdf-images';

type Read = { file: File; found?: PdfImagesFound; problem?: PdfImagesProblem };

export function usePdfImages(file: File | undefined) {
    const [read, setRead] = useState<Read>();
    useEffect(() => {
        if (!file) return;
        let current = true;
        void findPdfImages(file).then(
            (found) => current && setRead({ file, found }),
            (error: unknown) => current && setRead({ file, problem: problemOf(error) }),
        );
        return () => {
            current = false;
        };
    }, [file]);
    return file && read?.file === file ? read : undefined;
}
