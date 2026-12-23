import { cva, type VariantProps } from 'class-variance-authority';
import { useCallback, type ReactNode } from 'react';

import { cn } from '@/lib/utils';

const drawingVariants = cva('min-w-0 overflow-hidden', {
    variants: { fit: { width: 'w-full', tile: 'h-[132px] w-full' } },
    defaultVariants: { fit: 'width' },
});

function SignatureDrawing({ html, fit }: { html: string } & VariantProps<typeof drawingVariants>) {
    const draw = useCallback(
        (box: HTMLDivElement | null) => {
            if (!box) return;
            const root = box.shadowRoot ?? box.attachShadow({ mode: 'open' });
            root.innerHTML = `<div style="all:initial;display:block;width:max-content">${html}</div>`;
            const sheet = root.firstElementChild as HTMLElement;
            const resize = () => {
                sheet.style.zoom = '1';
                const scale = Math.min(
                    1,
                    box.clientWidth / sheet.offsetWidth,
                    fit === 'tile' ? box.clientHeight / sheet.offsetHeight : 1,
                );
                sheet.style.zoom = String(scale || 1);
            };
            const observer = new ResizeObserver(resize);
            observer.observe(box);
            resize();
            return () => observer.disconnect();
        },
        [html, fit],
    );
    return <div ref={draw} className={drawingVariants({ fit })} />;
}

function EmailSheet({ children }: { children: ReactNode }) {
    return (
        <div className="grid h-max w-full max-w-[680px] content-start gap-3 bg-white p-5 text-sm leading-7 text-[#1e293b] shadow-[0_2px_10px_rgb(0_0_0/0.15)]">
            {children}
        </div>
    );
}

const emailLineVariants = cva('m-0 min-h-[1lh] break-words', {
    variants: {
        kind: { body: '', subject: 'border-b border-[#cbd5e1] pb-3 font-semibold' },
    },
    defaultVariants: { kind: 'body' },
});

function EmailLine({
    kind,
    children,
}: VariantProps<typeof emailLineVariants> & { children: ReactNode }) {
    return <p className={emailLineVariants({ kind })}>{children}</p>;
}

function EmailLines({ children }: { children: ReactNode }) {
    return <div>{children}</div>;
}

function SignatureTile({
    name,
    detail,
    html,
    selected,
    onClick,
}: {
    name: string;
    detail: string;
    html: string;
    selected: boolean;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            aria-pressed={selected}
            onClick={onClick}
            className={cn(
                'grid w-full min-w-0 cursor-pointer overflow-hidden rounded-lg border border-border bg-card text-left hover:border-border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                selected && 'border-primary hover:border-primary',
            )}
        >
            <span inert className="block bg-white p-3">
                <SignatureDrawing html={html} fit="tile" />
            </span>
            <span
                className={cn(
                    'flex items-center gap-2 border-t border-border px-3 py-2 text-xs',
                    selected && 'bg-primary-soft',
                )}
            >
                <b className="truncate font-semibold text-foreground">{name}</b>
                <span className="ml-auto text-muted-foreground">{detail}</span>
            </span>
        </button>
    );
}

export { EmailLine, EmailLines, EmailSheet, SignatureDrawing, SignatureTile };
