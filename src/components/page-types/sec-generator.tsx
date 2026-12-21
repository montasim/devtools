import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { SecGenResult } from '@/components/page-types/sec-gen-result';
import { SEC_GEN_TOOLS } from '@/components/page-types/sec-gen-tools';
import { SecToolPage } from '@/components/page-types/sec-tool-page';
import { SEC_TOOL_PAGES } from '@/components/page-types/sec-tool-setups';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';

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
    const setup = SEC_TOOL_PAGES[id];
    if (setup)
        return <SecToolPage id={id} setup={setup} title={title} tasks={tasks} state={state} />;
    const tool = SEC_GEN_TOOLS[id];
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
                items: [{ label: 'Text file' }],
            }}
            sheetTitle="Options"
            main={(size) => (tool ? <SecGenResult tool={tool} size={size} /> : null)}
            status={
                <>
                    <StatusNote>Generated on this device</StatusNote>
                    <BarSpacer />
                    <StatusNote>Save keeps the settings</StatusNote>
                </>
            }
        />
    );
}
