import type { DevNetTool } from '@/components/page-types/dev-net-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { netTool } from '@/lib/dev-net';

export function useNetTool(base: DevNetTool) {
    const identity = useToolIdentity();
    const values = useToolValues();
    return identity ? netTool(identity.id, base, (key) => settingOf(values, key)) : base;
}
