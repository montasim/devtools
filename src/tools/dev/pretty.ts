import type { Plugin } from 'prettier';

import { ToolError } from '@/tools/define';

type Language = 'html' | 'css' | 'babel-ts' | 'graphql' | 'yaml';

const PLUGINS: Record<Language, () => Promise<{ default: Plugin }[]>> = {
    html: () =>
        Promise.all([
            import('prettier/plugins/html'),
            import('prettier/plugins/postcss'),
            import('prettier/plugins/babel'),
            import('prettier/plugins/estree') as Promise<{ default: Plugin }>,
        ]),
    css: () => Promise.all([import('prettier/plugins/postcss')]),
    'babel-ts': () =>
        Promise.all([
            import('prettier/plugins/babel'),
            import('prettier/plugins/estree') as Promise<{ default: Plugin }>,
        ]),
    graphql: () => Promise.all([import('prettier/plugins/graphql')]),
    yaml: () => Promise.all([import('prettier/plugins/yaml')]),
};

type Problem = { message?: string; loc?: { start?: { line: number; column: number } } };

export function parseError(error: unknown, name: string) {
    const { message = '', loc } = error as Problem;
    const [reason = ''] = message.split('\n');
    const plain = reason
        .replace(/\s*\(\d+:\d+\)\s*$/, '')
        .replace(/^(Css)?SyntaxError:\s*/, '')
        .replace(/^Syntax Error:\s*/, '')
        .replace(/\s*For more info see .*$/, '');
    return new ToolError(
        `Can’t read this ${name}`,
        loc?.start ? `Line ${loc.start.line}, column ${loc.start.column}: ${plain}` : plain,
    );
}

export async function pretty(
    language: Language,
    name: string,
    source: string,
    options: Record<string, unknown>,
) {
    const [{ format }, plugins] = await Promise.all([
        import('prettier/standalone'),
        PLUGINS[language](),
    ]);
    try {
        const result = await format(source, {
            parser: language,
            plugins: plugins.map((plugin) => plugin.default),
            ...options,
        });
        return result.replace(/\n$/, '');
    } catch (error) {
        throw parseError(error, name);
    }
}
