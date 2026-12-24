import type { FileKey } from '@/lib/playground/files';

const PARSERS = { html: 'html', css: 'css', js: 'babel' } as const;

export async function formatCode(key: FileKey, code: string) {
    if (!code.trim()) return code;
    const [prettier, ...plugins] = await Promise.all([
        import('prettier/standalone'),
        import('prettier/plugins/babel'),
        import('prettier/plugins/estree'),
        import('prettier/plugins/postcss'),
        import('prettier/plugins/html'),
    ]);
    return prettier.format(code, { parser: PARSERS[key], plugins: plugins as never, tabWidth: 2 });
}
