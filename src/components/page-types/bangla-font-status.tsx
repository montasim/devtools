import { settingOf } from '@/components/page-types/pdf-run';
import { StatusNote } from '@/components/ui/code';
import { useToolValues } from '@/hooks/use-tool-values';
import { filterFonts } from '@/lib/bangla-fonts';
import { t } from '@/lib/language';

export function BanglaFontStatus() {
    const values = useToolValues();
    const fonts = filterFonts(
        String(settingOf(values, 'filter') ?? ''),
        String(settingOf(values, 'style') ?? 'All'),
    );
    const bundled = fonts.filter((font) => font.bundled).length;
    return (
        <StatusNote>
            {t('{{a}} {{b}} · {{c}} bundled · {{d}} on device', {
                a: fonts.length,
                b: fonts.length === 1 ? 'font' : 'fonts',
                c: bundled,
                d: fonts.length - bundled,
            })}
        </StatusNote>
    );
}
