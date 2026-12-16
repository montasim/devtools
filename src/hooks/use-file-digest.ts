import { settingOf } from '@/components/page-types/pdf-run';
import { useToolValues } from '@/hooks/use-tool-values';
import { compareDigest, sampleDigest } from '@/lib/file-digest';

export const HASHED_FILE = 'installer-2.4.1.dmg';

export function useFileDigest() {
    const values = useToolValues();
    const algorithm = String(settingOf(values, 'algorithm') ?? 'SHA-256');
    const digest = sampleDigest(HASHED_FILE, algorithm);
    return {
        algorithm,
        digest,
        verdict: compareDigest(digest, String(settingOf(values, 'expected') ?? '')),
    };
}
