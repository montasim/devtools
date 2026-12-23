import { useState } from 'react';

type Facts = { seconds: number; width: number; height: number };

const NONE: Facts = { seconds: 0, width: 0, height: 0 };

export function useMediaFacts(
    file: File | undefined,
    player: { duration: number; width: number; height: number } | undefined,
): Facts {
    const [kept, setKept] = useState<Facts & { file?: File }>(NONE);
    const { duration = 0, width = 0, height = 0 } = player ?? {};
    const news =
        duration > 0 &&
        (kept.file !== file ||
            kept.seconds !== duration ||
            kept.width !== width ||
            kept.height !== height);
    if (news) setKept({ file, seconds: duration, width, height });
    return kept.file === file ? kept : NONE;
}
