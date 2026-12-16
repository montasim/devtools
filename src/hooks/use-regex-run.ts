import { settingOf } from '@/components/page-types/pdf-run';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { useToolValues } from '@/hooks/use-tool-values';
import { runRegex } from '@/lib/regex-run';

export const REGEX_SAMPLES: Record<string, string> = {
    'developer-split': 'apple,banana,cherry,date',
    'developer-extract': 'Order 1042 shipped 3 items.\nInvoice 77 is due on 17 Dec.',
};

export function useRegexRun() {
    const identity = useToolIdentity();
    const values = useToolValues();
    const id = identity?.id ?? '';
    const text = (key: string) => String(settingOf(values, key) ?? '');
    return runRegex(
        id === 'developer-split' ? 'split' : 'extract',
        REGEX_SAMPLES[id] ?? '',
        text('pattern'),
        text('flags'),
        Math.max(0, Math.round(Number(text('group')) || 0)),
    );
}
