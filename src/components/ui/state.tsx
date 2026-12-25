import {
    Alert02Icon,
    AlertCircleIcon,
    Cancel01Icon,
    FolderUploadIcon,
    Link01Icon,
    Upload04Icon,
} from '@hugeicons/core-free-icons';
import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import { cva, type VariantProps } from 'class-variance-authority';
import type { ReactNode } from 'react';

import { Button } from '@/components/ui/button';
import { FileImportMenu } from '@/components/ui/file-import-menu';
import { usePhone, useTouchText } from '@/hooks/use-phone';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

function DropZone({
    icon,
    title,
    detail,
    action,
    kind = 'file',
    limit,
    onChoose,
    onUrl,
    folder,
    folderIcon = FolderUploadIcon,
    onFolder,
}: {
    icon: IconSvgElement;
    title: string;
    detail: string;
    action: string;
    onChoose?: () => unknown;
    onUrl?: (file: File) => unknown;
    folder?: string;
    folderIcon?: IconSvgElement;
    onFolder?: () => unknown;
} & (
    | {
          kind?: 'file';
          limit: string;
          onFiles?: (files: File[]) => void;
          multiple?: boolean;
      }
    | { kind: 'permission'; limit?: undefined; onFiles?: undefined }
)) {
    const phone = usePhone();
    const worded = useTouchText();
    return (
        <div className="flex min-h-0 flex-1 overflow-auto bg-canvas">
            <div className="m-auto grid w-[min(460px,calc(100%-40px))] justify-items-center gap-2 rounded-3xl border-2 border-dashed border-border-strong bg-card px-[22px] py-[30px] text-center">
                <HugeiconsIcon icon={icon} className="size-[30px] text-primary" />
                <span className="text-lg font-semibold text-foreground">{worded(title)}</span>
                <p className="m-0 text-sm text-muted-foreground">{worded(detail)}</p>
                <div className="flex flex-wrap justify-center gap-2">
                    <Button variant="primary" onClick={() => void onChoose?.()}>
                        {kind === 'file' ? <HugeiconsIcon icon={Upload04Icon} /> : null}
                        {t(action)}
                    </Button>
                    {onUrl ? (
                        <FileImportMenu
                            onFiles={(files) => {
                                const file = files[0];
                                if (file) void onUrl(file);
                            }}
                            label="From URL"
                            icon={Link01Icon}
                            variant="outline"
                            urlOnly
                        />
                    ) : null}
                    {folder ? (
                        <Button onClick={() => void onFolder?.()}>
                            <HugeiconsIcon icon={folderIcon} />
                            {t(folder)}
                        </Button>
                    ) : null}
                </div>
                {kind === 'file' ? (
                    <p className="m-0 text-sm text-muted-foreground">
                        {phone ? limit : t('{{a}} · or paste with Ctrl+V', { a: limit })}
                    </p>
                ) : null}
            </div>
        </div>
    );
}

const noticeVariants = cva(
    'mx-3 mt-2.5 flex flex-none items-start gap-2.5 rounded-[10px] border px-3 py-2.5 text-sm [&>svg]:mt-px [&>svg]:size-[18px] [&>svg]:flex-none [&>[data-size=bare]]:mt-px [&>[data-size=bare]]:size-[18px] [&>[data-size=bare]>svg]:size-[18px]',
    {
        variants: {
            tone: {
                error: 'border-destructive/30 bg-destructive-soft text-destructive',
                warning: 'border-warning/30 bg-warning-soft text-warning',
                info: 'border-border bg-secondary text-muted-foreground',
            },
        },
        defaultVariants: { tone: 'info' },
    },
);

const NOTICE_ICONS = { error: AlertCircleIcon, warning: Alert02Icon, info: Link01Icon };

function Notice({
    tone = 'info',
    title,
    detail,
    action,
    onAction,
    onDismiss,
}: VariantProps<typeof noticeVariants> & {
    title: string;
    detail: string;
    action?: string;
    onAction?: () => void;
    onDismiss?: () => void;
}) {
    const worded = useTouchText();
    return (
        <div role={tone === 'error' ? 'alert' : 'status'} className={noticeVariants({ tone })}>
            <HugeiconsIcon icon={NOTICE_ICONS[tone ?? 'info']} />
            <div className="grid flex-1 gap-0.5">
                <b className="font-semibold text-inherit">{worded(title)}</b>
                <span>{worded(detail)}</span>
            </div>
            {action ? (
                <Button size="sm" onClick={onAction}>
                    {t(action)}
                </Button>
            ) : null}
            {onDismiss ? (
                <Button variant="ghost" size="bare" aria-label={t('Dismiss')} onClick={onDismiss}>
                    <HugeiconsIcon icon={Cancel01Icon} />
                </Button>
            ) : null}
        </div>
    );
}

function NoticeLayout({ notice, children }: { notice?: ReactNode; children: ReactNode }) {
    return (
        <div className={cn('flex min-h-0 flex-1 flex-col', notice && 'bg-canvas')}>
            {t(notice)}
            <div className={cn('flex min-h-0 flex-1 flex-col', notice && 'mt-2.5')}>
                {t(children)}
            </div>
        </div>
    );
}

export { DropZone, Notice, NoticeLayout };
