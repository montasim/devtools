import { Alert02Icon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';

import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useQueryRun } from '@/hooks/use-query-run';

export function DataQueryStatus() {
    const run = useQueryRun();
    return (
        <>
            {run.error ? (
                <StatusNote tone="danger" icon={Alert02Icon}>
                    Can’t run
                </StatusNote>
            ) : (
                <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                    {run.matches.length} {run.matches.length === 1 ? 'result' : 'results'}
                </StatusNote>
            )}
            {run.note ? <StatusNote>{run.note}</StatusNote> : null}
            <BarSpacer />
            <StatusNote>Updates as you type</StatusNote>
        </>
    );
}
