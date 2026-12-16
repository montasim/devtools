import { settingOf } from '@/components/page-types/pdf-run';
import { useToolValues } from '@/hooks/use-tool-values';

export function TranscriptLanguage() {
    const language = String(settingOf(useToolValues(), 'language') ?? 'Auto-detect');
    return (
        <>
            {language === 'Auto-detect'
                ? '4 segments · English, detected'
                : `4 segments · ${language}, as chosen`}
        </>
    );
}
