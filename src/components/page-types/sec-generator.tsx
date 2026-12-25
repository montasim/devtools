import { useMemo, useState } from 'react';

import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SecGenResult } from '@/components/page-types/sec-gen-result';
import { SEC_GEN_TOOLS } from '@/components/page-types/sec-gen-tools';
import { SecToolPage } from '@/components/page-types/sec-tool-page';
import { SEC_TOOL_PAGES } from '@/components/page-types/sec-tool-setups';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useOwnValues } from '@/hooks/use-own-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { randomNumbers } from '@/lib/calc-results';
import { downloadText } from '@/lib/download';
import { generate } from '@/lib/sec-gen';
import { t } from '@/lib/language';

const STATES: ToolStates = {
    work: { title: 'Generating', steps: [{ label: 'Generate on this device', seconds: 1 }] },
    error: {
        title: 'Check the settings',
        detail: 'One of the settings can’t be used. The result keeps the last valid one.',
    },
    warning: {
        title: 'Weak result',
        detail: 'These settings give fewer than 64 bits of randomness.',
    },
};

const freshPool = () => crypto.getRandomValues(new Uint8Array(16384));

const UTILITY_GENERATOR_IDS = new Set([
    'random-number-generator',
    'random-color-generator',
    'random-name-generator',
    'random-picker',
    'dice-roller',
]);

export function SecGeneratorPage({ title = 'Password generator', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const id = identity?.id ?? 'password-generator';
    const values = useOwnValues(id);
    const [pool, setPool] = useState(freshPool);
    const tool = SEC_GEN_TOOLS[id];
    const made = useMemo(() => {
        if (!tool) return undefined;
        if (!tool.numbers)
            return {
                lines: [],
                label: tool.label,
                detail: tool.detail,
                meter: tool.meter,
                ...generate(id, values, pool),
            };
        const lines = randomNumbers(values, pool);
        const order =
            values.order === 'Ascending'
                ? 'low to high'
                : values.order === 'Descending'
                  ? 'high to low'
                  : 'in the order drawn';
        return {
            lines,
            label: `${lines.length} ${lines.length === 1 ? 'number' : 'numbers'} from ${String(values.min ?? 1)} to ${String(values.max ?? 100)}`,
            detail: `${values.duplicates === 'Unique' ? 'No repeats' : 'Duplicates allowed'} · ${order}`,
        };
    }, [id, tool, values, pool]);
    const setup = SEC_TOOL_PAGES[id];
    if (setup)
        return <SecToolPage id={id} setup={setup} title={title} tasks={tasks} state={state} />;
    return (
        <ToolWorkspace
            history={[{ label: 'Generate', kind: 'run', minutesAgo: 2 }]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            optionsRight={UTILITY_GENERATOR_IDS.has(id)}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    {
                        label: 'Text (.txt)',
                        waiting: !made?.lines.length,
                        onSelect: () =>
                            downloadText(`${id}.txt`, `${made?.lines.join('\n') ?? ''}\n`),
                    },
                ],
            }}
            sheetTitle="Settings"
            exactFormats
            main={(size) =>
                tool && made ? (
                    <SecGenResult
                        made={made}
                        look={
                            id === 'random-color-generator'
                                ? 'colors'
                                : tool.kind === 'list'
                                  ? 'list'
                                  : 'value'
                        }
                        size={size}
                        onNew={() => setPool(freshPool())}
                    />
                ) : null
            }
            status={
                <>
                    <StatusNote>{t('Generated on this device')}</StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Save keeps the settings')}</StatusNote>
                </>
            }
        />
    );
}
