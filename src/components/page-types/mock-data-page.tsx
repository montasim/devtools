import { MockDataResult } from '@/components/page-types/mock-data-result';
import { MockDataStatus } from '@/components/page-types/mock-data-status';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { useOwnValues } from '@/hooks/use-own-values';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { mockData } from '@/lib/mock-data';
import { downloadResult } from '@/lib/result-downloads';

const STATES: ToolStates = {
    work: { title: 'Building the result', steps: [{ label: 'Apply the settings', seconds: 1 }] },
    error: { title: 'Check the settings', detail: 'One of the values can’t be used.' },
    warning: { title: 'Large result', detail: 'The preview shows the start.' },
};

export function MockDataPage({ title = 'Mock data generator', tasks, state }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'mock-data-generator';
    const csv = id === 'mock-csv-generator';
    const values = useOwnValues(id);
    return (
        <ToolWorkspace
            history={[{ label: 'Change the settings', kind: 'setting', minutesAgo: 3 }]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            formResult={<MockDataResult />}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: (csv ? ['CSV'] : ['JSON', 'CSV', 'SQL', 'TypeScript']).map((label) => ({
                    label,
                    onSelect: () => {
                        const text = mockData(id, (key) =>
                            key === 'format' ? label.toLowerCase() : values[key],
                        ).lines.join('\n');
                        downloadResult(title, label, text, text);
                    },
                })),
            }}
            settingsFirst
            settingsRight
            optionsRight
            inspectorLabel="Settings"
            main={null}
            status={<MockDataStatus />}
        />
    );
}
