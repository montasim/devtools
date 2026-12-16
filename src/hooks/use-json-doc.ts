import type { DataJsonTool } from '@/components/page-types/data-json-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { jsonDocument } from '@/lib/data-convert';

export function useJsonDoc(tool: DataJsonTool) {
    const identity = useToolIdentity();
    const values = useToolValues();
    const get = (key: string) => settingOf(values, key);
    const live = identity ? jsonDocument(identity.id, get) : undefined;
    const folded = get('expand-collapse') === 'Collapse';
    return {
        ...tool,
        lines: folded ? tool.folded : tool.lines,
        ...live,
        wrap: get('wrap-lines') === true,
    };
}
