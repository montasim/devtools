import { useEffect } from 'react';
import { useChosenFiles } from '@/stores/chosen-files';

const NONE: File[] = [];

export function useOpenedFiles(tool: string) {
    const files = useChosenFiles((state) => state.files[tool]) ?? NONE;
    const read = useChosenFiles((state) => state.read);
    useEffect(() => read(tool), [read, tool]);
    return files;
}
