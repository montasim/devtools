import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { audioResult, videoResult, type MediaFacts } from '@/lib/media-edit';

export function useMediaResult(kind: 'video' | 'audio', source?: MediaFacts) {
    const ctx = useToolValues();
    const identity = useToolIdentity();
    const values = Object.fromEntries(
        (ctx?.fields ?? []).map((field) => [field.key, ctx?.values[field.key] ?? field.i]),
    );
    return (kind === 'video' ? videoResult : audioResult)(identity?.id ?? '', values, source);
}
