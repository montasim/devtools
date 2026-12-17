import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { jsonDiff } from '@/lib/json-diff';
import { mdDiff } from '@/lib/md-diff';

export type DiffIgnore = { space: boolean; fold: boolean };

export function useJsonDiff(ignore?: DiffIgnore) {
    const values = useToolValues();
    const identity = useToolIdentity();
    const own = (key: string) => values?.fields.some((field) => field.key === key);
    const get = (key: string) =>
        ignore && key === 'ignoreSpace' && !own(key)
            ? ignore.space
            : ignore && key === 'ignoreCase' && !own(key)
              ? ignore.fold
              : settingOf(values, key);
    return {
        ...(identity?.id === 'markdown-diff' ? mdDiff(get) : jsonDiff(get)),
        sideBySide: get('list-side-by-side') === 'Side by side',
        wrap: get('wrap-lines') === true,
    };
}
