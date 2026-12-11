/**
 * Where a chat message goes: the image and PDF actions, or the tool tasks, and with which input.
 * The page and the end-to-end bench (src/dev/tool-bench/e2e.ts) both call this, so the bench
 * measures what the chat does.
 */
import type { Step } from '@/features/ai/file-commands/plan';
import { planRequest } from '@/features/ai/file-commands/plan';
import { planToolRequest, type ToolRequest } from '@/features/ai/tool-commands/plan';
import { splitMessage, splitPair } from '@/features/ai/tool-commands/split';

/** Text the tool tasks take: a pasted input, a text file, or a tool's result. */
export const isTextFile = (file: Pick<File, 'name' | 'type'>) =>
    /^text\/|json|xml|yaml|toml|csv|javascript|typescript|sql|x-sh/.test(file.type) ||
    /\.(txt|json|jsonc|csv|tsv|md|markdown|ya?ml|toml|env|ini|xml|html?|sql|js|mjs|ts|tsx|jsx|css|graphql|gql|log|diff|patch|jwt|pem)$/i.test(
        file.name,
    );

export interface ToolRoute extends ToolRequest {
    /** The input was found in the message's words: shown in the card to check. */
    typed?: boolean;
}

export type Routed =
    /** Image and PDF actions; no steps when none takes the file or the model isn't ready. */
    | { kind: 'files'; files: File[]; steps: Step[] }
    /** Tool tasks; no step while the model isn't ready. */
    | { kind: 'tools'; request: ToolRoute; step: Step | null };

/**
 * @param attached files sent with this message (pasted text arrives as a text file)
 * @param earlier the files of the last result, or else of the last message with files
 */
export async function routeMessage(
    request: string,
    attached: readonly File[],
    earlier: readonly File[],
): Promise<Routed> {
    const files = attached.length ? attached : earlier;
    // Images and PDFs, attached or from before: their actions
    const media = files.filter((file) => !isTextFile(file));
    if (media.length)
        return { kind: 'files', files: media, steps: await planRequest(request, media[0]) };
    // Text typed in this message, else attached or pasted as a file, else the last result
    const split = attached.length ? undefined : splitMessage(request);
    // "compare A with B": both typed in the message, for a compare task
    const pair = attached.length ? null : splitPair(request);
    const tools: ToolRoute = pair
        ? { text: pair.request, inputs: pair.inputs, typed: true }
        : split?.input
          ? {
                // A guessed split routes on the whole message (docs/ai-workspace-tools-plan.md)
                text: split.how === 'trailing' ? request : split.request,
                inputs: [split.input],
                typed: true,
                guessed: split.how === 'trailing',
            }
          : files.length
            ? {
                  text: request,
                  inputs: await Promise.all(files.map((file) => file.text())),
                  inherited: !attached.length,
              }
            : { text: request, inputs: [] };
    return { kind: 'tools', request: tools, step: await planToolRequest(tools) };
}
