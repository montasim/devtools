import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { jsonDiff } from '@/lib/json-diff';
import { mdDiff } from '@/lib/md-diff';

export function useJsonDiff() {
    const values = useToolValues();
    const identity = useToolIdentity();
    const get = (key: string) => settingOf(values, key);
    return {
        ...(identity?.id === 'md-compare' ? mdDiff(get) : jsonDiff(get)),
        sideBySide: get('list-side-by-side') === 'Side by side',
        wrap: get('wrap-lines') === true,
    };
}
