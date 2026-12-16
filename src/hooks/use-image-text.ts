import { settingOf } from '@/components/page-types/pdf-run';
import { useToolValues } from '@/hooks/use-tool-values';
import { asciiArt, base64Lines } from '@/lib/image-text';

export function useImageText(mode: 'ascii' | 'base64') {
    const values = useToolValues();
    const setting = (key: string, fallback: string) => String(settingOf(values, key) ?? fallback);
    if (mode === 'base64') {
        const output = setting('b64Output', 'Base64');
        return {
            lines: base64Lines(output),
            status: `${output} · ${output === 'Data URL' ? '4.3 MB' : '4.3 MB without the prefix'}`,
        };
    }
    const columns = Number.parseInt(setting('columns', '80'), 10) || 80;
    const style = setting('mode', 'Plain ASCII');
    const invert = settingOf(values, 'invert') === true;
    const lines = asciiArt(columns, style, invert);
    const bytes = lines.reduce((sum, line) => sum + new Blob([line]).size + 1, 0);
    return {
        lines,
        status: `${style} · ${columns} columns · ${lines.length} rows · ${bytes.toLocaleString('en-GB')} B${invert ? ' · inverted' : ''}`,
    };
}
