/**
 * The request and its input typed or pasted into one chat message, and a rule-based split back
 * into the two. Measures piece 1 of docs/ai-workspace-tools-plan.md: the bench's tests give the
 * input apart; a chat message doesn't.
 */
export { splitMessage } from '@/features/ai/tool-commands/split';

export interface Mixed {
    /** How the message was put together. */
    shape: 'below' | 'above' | 'colon' | 'quoted' | 'appended';
    message: string;
    request: string;
    input: string;
}

const multiline = (input: string) => input.includes('\n');

/** The ways people write a request with its input: on lines below or above, after a colon, in quotes, or just after. */
export function mixedMessages(request: string, input: string): Mixed[] {
    const r = request.trim().replace(/[?.!]+$/, '');
    const out: Mixed[] = [
        { shape: 'below', message: `${request.trim()}\n\n${input}`, request, input },
        { shape: 'above', message: `${input}\n\n${request.trim()}`, request, input },
    ];
    if (!multiline(input))
        out.push(
            { shape: 'colon', message: `${r}: ${input}`, request, input },
            { shape: 'quoted', message: `${r} "${input}"`, request, input },
            { shape: 'appended', message: `${r} ${input}`, request, input },
        );
    return out;
}
