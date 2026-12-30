import { useNavigate } from '@tanstack/react-router';
import { useCallback } from 'react';

import { findTool } from '@/lib/catalog';
import { t } from '@/lib/language';
import { fileHelp, filesIn } from '@/lib/tool-help';
import { useToolValuesStore } from '@/stores/tool-values';
import type { ToolAction, ToolHelp } from '@/tools/define';

async function carry(tool: string, input: unknown) {
    const files = filesIn(input);
    if (files.length) return (await import('@/lib/hand-file')).handFiles(tool, files);
    if (typeof input === 'string') (await import('@/lib/fill-tool')).fillTool(tool, input, {});
}

export function useToolHelp() {
    const navigate = useNavigate();
    return useCallback(
        (toolId: string, input: unknown, given?: ToolHelp): ToolAction | undefined => {
            const help = fileHelp(toolId, input) ?? given;
            const target = help?.tool ?? toolId;
            const moves = target !== toolId;
            const name = findTool(target)?.tool.name;
            if (!help || !name || (!moves && !help.values)) return undefined;
            return {
                label: help.label ?? t('Open in {{a}}', { a: t(name) }),
                run: () => {
                    const { set } = useToolValuesStore.getState();
                    for (const [key, value] of Object.entries(help.values ?? {}))
                        set(target, key, value);
                    if (!moves) return;
                    void carry(target, input).then(() =>
                        navigate({ to: '/tools/$toolId', params: { toolId: target } }),
                    );
                },
            };
        },
        [navigate],
    );
}
