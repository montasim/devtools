import { isPrivateKey } from '@/lib/private-key';
import { isSecretField, settingsFor } from '@/lib/tool-settings';
import { toolDefinition } from '@/tools';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';

const textKey = (toolId: string) =>
    !toolDefinition(toolId) &&
    settingsFor(toolId, '')?.f.some(
        (field) => field.key === 'title' && ['text', 'multiline'].includes(field.k),
    )
        ? 'title'
        : 'text';

console.assert(
    textKey('meme-generator') === 'title' && textKey('thread-splitter') === 'text',
    'a design tool gets the chat text as its headline',
);

export function fillTool(toolId: string, text: string, values: Record<string, ToolValue>) {
    const store = useToolValuesStore.getState();
    if (text && !isPrivateKey(text)) store.set(toolId, textKey(toolId), text);
    for (const [key, value] of Object.entries(values))
        if (!isSecretField({ key, l: key, k: '' })) store.set(toolId, key, value);
}
