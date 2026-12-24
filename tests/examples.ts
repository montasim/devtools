import { TOOLS } from '@/tools';

import type { Example } from './support';

const context = () => ({ signal: new AbortController().signal, progress: () => undefined });

export async function exampleFor(id: string): Promise<Example | null> {
    const definition = TOOLS[id];
    const example = definition?.examples[0];
    if (!definition || !example) return null;
    const options = example.options as Record<string, unknown>;
    const plain = await Promise.resolve()
        .then(() => definition.run(example.input, definition.options.parse({}), context()))
        .then(
            (result) => String(definition.emailText(result)),
            () => '',
        );
    return {
        input: example.input,
        inputKind: definition.input,
        options,
        expected: definition.emailText(example.result),
        plain,
        secret: definition.effects === 'secret',
        varies: Boolean(definition.varies),
        secrets: Object.entries(options)
            .filter(([key]) => /password|secret|key/i.test(key))
            .map(([, value]) => String(value)),
    };
}

export const generatesAlone = (id: string) => TOOLS[id]?.input === 'none';
