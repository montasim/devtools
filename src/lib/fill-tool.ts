import { isPrivateKey } from '@/lib/private-key';
import { isSecretField } from '@/lib/tool-settings';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';

export function fillTool(toolId: string, text: string, values: Record<string, ToolValue>) {
    const store = useToolValuesStore.getState();
    if (text && !isPrivateKey(text)) store.set(toolId, 'text', text);
    for (const [key, value] of Object.entries(values))
        if (!isSecretField({ key, l: key, k: '' })) store.set(toolId, key, value);
}
