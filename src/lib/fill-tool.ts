import { staleDetails } from '@/lib/email-words';
import { isPrivateKey } from '@/lib/private-key';
import { isSecretField, settingsFor } from '@/lib/tool-settings';
import { toolDefinition } from '@/tools';
import { isPdfTool } from '@/tools/pdf/index';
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

export const takesHeadline = (toolId: string) => textKey(toolId) === 'title';

export function headlineIn(ask: string) {
    const quoted = ask.match(/"([^"]+)"|“([^”]+)”|‘([^’]+)’|(?<!\p{L})'([^']+)'/u);
    const said = ask.match(/\b(?:says?|saying|reads?|reading|captioned|titled)[:\s]+(.+)$/i);
    return (quoted?.slice(1).find(Boolean) ?? said?.[1] ?? '').trim();
}

console.assert(
    headlineIn('a meme saying ship it on friday') === 'ship it on friday' &&
        headlineIn('add the caption “Hello” to this') === 'Hello' &&
        headlineIn('make a meme') === '',
    'the words for a picture are read from the request',
);

export function fillTool(toolId: string, text: string, values: Record<string, ToolValue>) {
    const store = useToolValuesStore.getState();
    if (text && !isPrivateKey(text)) store.set(toolId, textKey(toolId), text);
    if (isPdfTool(toolId) && settingsFor(toolId, '')?.f.some((field) => field.key === 'range'))
        store.set(toolId, 'range', '');
    for (const key of staleDetails(toolId, values, store.tools[toolId])) store.set(toolId, key, '');
    for (const [key, value] of Object.entries(values))
        if (!isSecretField({ key, l: key, k: '' }) && !isPrivateKey(String(value)))
            store.set(toolId, key, value);
}
