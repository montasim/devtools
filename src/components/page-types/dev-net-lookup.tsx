import { RefreshIcon, SquareLock02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useMemo } from 'react';

import { DevNetResult } from '@/components/page-types/dev-net-result';
import { DevNetSummary } from '@/components/page-types/dev-net-summary';
import type { DevNetSetup } from '@/components/page-types/dev-net-tools';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useTypedSecrets } from '@/hooks/use-typed-secrets';
import { NO_VALUES, useNetRun } from '@/hooks/use-net-run';
import { runMessage } from '@/hooks/use-tool-run';
import { reportDownloads } from '@/lib/net-downloads';
import { historyTime } from '@/lib/tool-history';
import { useToolValuesStore } from '@/stores/tool-values';
import type { NetReport } from '@/tools/dev-net/report';
import { t } from '@/lib/language';

export function DevNetLookup({
    id,
    setup,
    title = setup.action,
    tasks,
    state,
}: PageTypeProps & { id: string; setup: DevNetSetup }) {
    const saved = useToolValuesStore((store) => store.tools[id] ?? NO_VALUES);
    const [secrets, setSecrets] = useTypedSecrets(id);
    const values = useMemo(() => ({ ...saved, ...secrets }), [saved, secrets]);
    const { run, ready, start, ranAt, changed } = useNetRun(id, values, setup);
    const report = run.status === 'ready' ? (run.result as NetReport) : undefined;
    const working = run.status === 'work';
    const states: ToolStates = {
        work: { title: setup.work, steps: [{ label: setup.work, seconds: 2 }] },
        error: {
            ...runMessage(run),
            ...(setup.asYouType ? {} : { action: 'Try again', onAction: start }),
        },
        warning: { title: 'Check the settings', detail: 'One of the settings can’t be used.' },
    };
    return (
        <ToolWorkspace
            history={[]}
            run={run}
            secrets={secrets}
            onSecret={(key, value) => setSecrets((current) => ({ ...current, [key]: value }))}
            state={
                state && state !== 'ready'
                    ? state
                    : run.status === 'error'
                      ? 'error'
                      : working
                        ? 'work'
                        : 'ready'
            }
            states={states}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            guide={setup.guide}
            hints={setup.hints}
            exactFormats
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: reportDownloads(title, report),
            }}
            main={
                <DevNetResult
                    report={report}
                    working={working}
                    empty={
                        run.status === 'error'
                            ? {
                                  title: 'No result',
                                  hint: 'Change the settings, then run it again.',
                              }
                            : setup.empty
                    }
                    changed={changed ? `Settings changed. Press ${setup.action}` : undefined}
                    actions={
                        setup.asYouType ? null : (
                            <Button
                                variant="primary"
                                size="sm"
                                disabled={!ready || working}
                                onClick={start}
                            >
                                <HugeiconsIcon icon={RefreshIcon} />
                                {t(setup.action)}
                            </Button>
                        )
                    }
                />
            }
            status={
                <>
                    <StatusNote>
                        {setup.asYouType
                            ? t('Updates as you type')
                            : ranAt && !working
                              ? t('Last run {{a}}', { a: historyTime(ranAt) })
                              : t('Not run yet')}
                    </StatusNote>
                    <BarSpacer />
                    <StatusNote icon={SquareLock02Icon}>{setup.where}</StatusNote>
                </>
            }
            settingsFirst
            optionsRight
            keepInspector
            inspectorLabel="Settings"
            inspector={report ? <DevNetSummary id={id} report={report} /> : undefined}
        />
    );
}
