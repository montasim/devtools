import type { TextXformOutput, TextXformTool } from '@/components/page-types/text-xform-tools';
import { settingOf } from '@/components/page-types/pdf-run';
import { useToolValues } from '@/hooks/use-tool-values';

export function useTextXform(tool: TextXformTool | undefined, fallback: TextXformOutput) {
    const values = useToolValues();
    const typed = settingOf(values, 'text');
    const input = typeof typed === 'string' && typed.trim() ? typed.split('\n') : undefined;
    const base = tool ?? fallback;
    const ran = tool?.run?.(input, (key) => settingOf(values, key)) ?? {};
    return { ...base, input: input ?? base.input, ...ran };
}
