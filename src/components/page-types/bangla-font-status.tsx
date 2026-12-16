import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { useToolValues } from '@/hooks/use-tool-values';
import { filterFonts } from '@/lib/bangla-fonts';

export function BanglaFontStatus() {
    const values = useToolValues();
    const fonts = filterFonts(
        String(settingOf(values, 'filter') ?? ''),
        String(settingOf(values, 'style') ?? 'All'),
    );
    const bundled = fonts.filter((font) => font.bundled).length;
    return (
        <StatusNote>
            {`${fonts.length} ${fonts.length === 1 ? 'font' : 'fonts'} · ${bundled} bundled · ${fonts.length - bundled} on device`}
        </StatusNote>
    );
}
