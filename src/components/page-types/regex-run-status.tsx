import { AlertCircleIcon } from '@hugeicons/core-free-icons';

import { StatusNote } from '@/components/ui/code';
import { useRegexRun } from '@/hooks/use-regex-run';

export function RegexRunStatus() {
    const run = useRegexRun();
    return run.error ? (
        <StatusNote tone="danger" icon={AlertCircleIcon}>
            {run.summary}: {run.error}
        </StatusNote>
    ) : (
        <StatusNote>{run.summary}</StatusNote>
    );
}
