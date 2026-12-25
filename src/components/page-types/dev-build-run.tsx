import { useMemo } from 'react';

import { DevBuildResult } from '@/components/page-types/dev-build-result';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { ResultEmpty } from '@/components/ui/result-empty';
import { BarSpacer } from '@/components/ui/workspace';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { useToolRun } from '@/hooks/use-tool-run';
import { DEV_BUILD_GUIDES } from '@/lib/dev-guides';
import { dataDownloads } from '@/lib/data-views';
import { downloadResult } from '@/lib/result-downloads';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import type { AnyTool } from '@/tools/index';
import { t } from '@/lib/language';

const NO_VALUES: Record<string, ToolValue> = {};

const STATES: ToolStates = {
    work: { title: 'Building the result', steps: [{ label: 'Apply the settings', seconds: 1 }] },
    error: { title: 'Check the settings', detail: 'One of the values can’t be used.' },
    warning: { title: 'Large result', detail: 'This makes a lot of output.' },
};

const KEYLESS = {
    title: 'Add a key to sign with',
    detail: 'Type the secret in Secret or private key.',
};

export function DevBuildRun({
    definition,
    title = definition.id,
    tasks,
    state,
}: PageTypeProps & { definition: AnyTool }) {
    const saved = useToolValuesStore((store) => store.tools[definition.id] ?? NO_VALUES);
    const [secrets, setSecrets] = useTypedSecrets(definition.id);
    const values = useMemo(() => ({ ...saved, ...secrets }), [saved, secrets]);
    const run = useToolRun(definition, null, values);
    const shown = run.status === 'ready' ? run.result : run.previous;
    const text = shown === undefined ? '' : String(shown);
    const keyless =
        definition.id === 'jwt-generator' && run.status === 'work' && !text && !values.key;
    const problem = keyless ? KEYLESS : run.status === 'error' ? run.error : undefined;
    return (
        <ToolWorkspace
            history={[{ label: 'Change the settings', kind: 'setting', minutesAgo: 3 }]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            run={run}
            idle={Boolean(problem)}
            guide={DEV_BUILD_GUIDES[definition.id]}
            secrets={secrets}
            onSecret={(key, value) => setSecrets((current) => ({ ...current, [key]: value }))}
            formResult={
                problem ? (
                    <ResultEmpty title={problem.title} hint={problem.detail} />
                ) : (
                    <DevBuildResult lines={text.split('\n')} />
                )
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: dataDownloads(definition.id, values, definition.downloads, text).map(
                    (label) => ({
                        label,
                        onSelect: () => {
                            if (run.status === 'ready')
                                downloadResult(title, label, run.result, text);
                        },
                    }),
                ),
            }}
            settingsFirst
            settingsRight
            optionsRight
            inspectorLabel="Settings"
            main={null}
            status={
                <>
                    <StatusNote>
                        {problem ? t('Waiting for the settings') : run.summary.join(' · ')}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote>{t('Updates as you change it')}</StatusNote>
                </>
            }
        />
    );
}
