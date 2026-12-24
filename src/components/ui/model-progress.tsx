import { downloadLine, type ModelDownload } from '@/components/ui/model-consent-dialog';
import { StripBar } from '@/components/ui/work-card';

export function ModelProgress({ progress }: { progress: ModelDownload }) {
    if (progress.failed)
        return (
            <span role="alert" className="text-xs text-destructive">
                {progress.failed}
            </span>
        );
    return (
        <span className="grid gap-1.5">
            <StripBar
                fraction={
                    progress.total > 0 && !progress.stage
                        ? Math.min(1, progress.done / progress.total)
                        : undefined
                }
            />
            <span
                role="status"
                aria-live="polite"
                className="text-xs text-muted-foreground tabular-nums"
            >
                {progress.stage ? `${progress.stage}…` : downloadLine(progress)}
            </span>
        </span>
    );
}
