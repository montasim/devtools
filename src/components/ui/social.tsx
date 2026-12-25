import { useEffect, useRef, type ReactNode } from 'react';

import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

function SocialCanvas({
    label,
    round,
    draw,
}: {
    label: string;
    round?: boolean;
    draw: (canvas: HTMLCanvasElement) => void;
}) {
    const ref = useRef<HTMLCanvasElement>(null);
    useEffect(() => {
        if (ref.current) draw(ref.current);
    }, [draw]);
    return (
        <canvas
            ref={ref}
            role="img"
            aria-label={t(label)}
            className={cn(
                'block max-h-full max-w-full bg-[repeating-conic-gradient(#e5e5e5_0_25%,#fff_0_50%)] bg-[length:16px_16px] object-contain shadow-[0_4px_18px_rgb(0_0_0/0.2)] motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0',
                round && 'rounded-full',
            )}
        />
    );
}

function SocialStage({ action, children }: { action: ReactNode } & Children) {
    return (
        <div className="flex min-h-0 flex-1 flex-col items-center gap-3 bg-canvas p-5">
            <div className="flex min-h-0 w-full flex-1 items-center justify-center">{children}</div>
            {t(action)}
        </div>
    );
}

function PostList({ children }: Children) {
    return (
        <div className="grid min-h-0 flex-1 content-start gap-2.5 overflow-auto bg-canvas p-5">
            {t(children)}
        </div>
    );
}

function PostCard({
    author,
    count,
    limit,
    position,
    over,
    children,
}: {
    author: string;
    count: number;
    limit: number;
    position?: string;
    over?: boolean;
} & Children) {
    return (
        <article
            className={cn(
                'grid gap-1.5 rounded-xl border bg-card px-3 py-2.5',
                over ? 'border-destructive/60' : 'border-border',
            )}
        >
            <header className="flex items-center gap-2">
                <span aria-hidden className="size-[26px] flex-none rounded-full bg-primary" />
                <b className="min-w-0 truncate font-semibold">{t(author)}</b>
                <span
                    className={cn(
                        'ms-auto flex-none text-2xs tabular-nums',
                        over ? 'font-semibold text-destructive' : 'text-muted-foreground',
                    )}
                >
                    {t(count.toLocaleString('en'))} / {t(limit.toLocaleString('en'))}
                </span>
            </header>
            <span className="[overflow-wrap:anywhere] whitespace-pre-wrap">
                {children}
                {position ? <span className="text-muted-foreground"> {position}</span> : null}
            </span>
        </article>
    );
}

function PostActions({ children }: Children) {
    return <div className="flex flex-wrap items-center gap-2">{t(children)}</div>;
}

export { PostActions, PostCard, PostList, SocialCanvas, SocialStage };
