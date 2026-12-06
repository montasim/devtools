export const TOKEN_INPUT_LIMIT = 200_000;
export const DEFAULT_TOKEN_CONTEXT = 128_000;

export interface TokenOptions {
    context: number;
    expectedOutput: number;
}

export async function countTokens(text: string, { context, expectedOutput }: TokenOptions) {
    if (text.length > TOKEN_INPUT_LIMIT) throw new Error('Use at most 200,000 characters.');
    const { encode } = await import('gpt-tokenizer/encoding/o200k_base');
    const input = encode(text, { disallowedSpecial: new Set() }).length;
    return {
        encoding: 'o200k_base',
        inputTokens: input,
        expectedOutput,
        context,
        contextUsedPercent: Number((((input + expectedOutput) / context) * 100).toFixed(2)),
        estimates: {
            claude: Math.round(input * 1.2),
            gemini: input,
            llama: Math.round(input * 1.1),
        },
    };
}

export type TokenCount = Awaited<ReturnType<typeof countTokens>>;
