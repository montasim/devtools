import type { ToolValues } from '@/hooks/use-tool-values';

export function settingOf(values: ToolValues | null, key: string) {
    if (!values) return undefined;
    return key in values.values
        ? values.values[key]
        : values.fields.find((field) => field.key === key)?.i;
}
