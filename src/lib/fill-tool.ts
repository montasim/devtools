import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';

export function fillTool(toolId: string, text: string, values: Record<string, ToolValue>) {
    const store = useToolValuesStore.getState();
    if (text) store.set(toolId, 'text', text);
    for (const [key, value] of Object.entries(values)) store.set(toolId, key, value);
}
