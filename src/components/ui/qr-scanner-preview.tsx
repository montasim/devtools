import { Button } from '@/components/ui/button';
import { CodeBlock } from '@/components/ui/code';
import { CapturePreview } from '@/components/ui/media';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { t } from '@/lib/language';

export function QrScannerPreview({
    source,
    stream,
    text,
    notice,
    size,
    onStop,
}: {
    source?: string;
    stream: MediaStream | null;
    text?: string;
    notice: string;
    size: WorkspaceSize;
    onStop: () => void;
}) {
    return (
        <div className="grid max-w-full justify-items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-sm">
            {stream ? (
                <CapturePreview stream={stream} size={size} />
            ) : source ? (
                <img
                    src={source}
                    alt={t('QR image to scan')}
                    className={
                        size === 'phone'
                            ? 'max-h-[260px] max-w-[260px] object-contain'
                            : 'max-h-[420px] max-w-[520px] object-contain'
                    }
                />
            ) : null}
            <span role="status" className="text-sm text-muted-foreground">
                {t(notice)}
            </span>
            {text ? <CodeBlock lines={text.split('\n')} wrap boxed numbered={false} /> : null}
            {stream ? <Button onClick={onStop}>{t('Stop camera')}</Button> : null}
        </div>
    );
}
