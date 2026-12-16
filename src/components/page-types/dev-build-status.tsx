import { StatusNote } from '@/components/ui/code';
import { BarSpacer } from '@/components/ui/workspace';
import { useBuildResult } from '@/hooks/use-build-result';

export function DevBuildStatus() {
    const result = useBuildResult();
    return (
        <>
            {result?.summary ? <StatusNote>{result.summary}</StatusNote> : null}
            <BarSpacer />
            <StatusNote>Updates as you change it</StatusNote>
        </>
    );
}
