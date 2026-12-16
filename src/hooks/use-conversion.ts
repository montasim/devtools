import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { convert } from '@/lib/data-convert';

export function useConversion() {
    const identity = useToolIdentity();
    const values = useToolValues();
    const get = (key: string) => settingOf(values, key);
    const result = identity ? convert(identity.id, get) : undefined;
    return result && { ...result, wrap: get('wrap-lines') === true };
}
