import { createContext, useContext } from 'react';

import type { SettingField } from '@/lib/tool-settings';
import type { ToolValue } from '@/stores/tool-values';

export type { ToolValue };

export type ToolValues = {
    fields: SettingField[];
    values: Record<string, ToolValue>;
    set: (key: string, value: ToolValue) => void;
    hints?: Record<string, string>;
};

export const ToolValuesContext = createContext<ToolValues | null>(null);

export function useToolValues() {
    return useContext(ToolValuesContext);
}
