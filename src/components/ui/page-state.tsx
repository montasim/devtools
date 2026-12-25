import { HugeiconsIcon, type IconSvgElement } from '@hugeicons/react';
import type { CSSProperties, ReactNode } from 'react';

import { PageStateArt, SCENE_HUES, type PageStateScene } from '@/components/ui/art-page-states';
import { Kbd } from '@/components/ui/kbd';
import { ArrowRight01Icon } from '@/lib/arrow-icons';
import { t } from '@/lib/language';

type Children = { children: ReactNode };

function PageState({
    scene,
    address,
    code,
    title,
    children,
    role,
}: {
    scene: PageStateScene;
    address?: string;
    code?: string;
    title: string;
    role?: 'alert' | 'status';
} & Children) {
    return (
        <div
            style={{ '--h': SCENE_HUES[scene] } as CSSProperties}
            className="flex min-h-0 flex-1 overflow-y-auto bg-card bg-[image:radial-gradient(70%_420px_at_50%_0,color-mix(in_oklab,var(--h)_16%,var(--card)),transparent)] bg-no-repeat"
        >
            <div
                role={role}
                className="m-auto grid w-[min(760px,100%)] min-w-0 justify-items-center gap-3 px-5 py-8 text-center motion-safe:animate-in motion-safe:duration-300 motion-safe:fade-in-0"
            >
                <PageStateArt scene={scene} address={address} />
                {code ? (
                    <span className="rounded-full bg-[color-mix(in_oklab,var(--h)_16%,var(--card))] px-2.5 py-0.5 text-xs font-bold tracking-[.06em] text-[color-mix(in_oklab,var(--h)_65%,var(--foreground))]">
                        {code}
                    </span>
                ) : null}
                <h1 className="m-0 text-[30px] leading-[1.2] font-semibold tracking-[-0.02em] text-balance phone:text-[24px]">
                    {t(title)}
                </h1>
                {t(children)}
            </div>
        </div>
    );
}

function PageStateText({ children }: Children) {
    return (
        <p className="m-0 max-w-[52ch] text-[15px] leading-[1.6] text-balance text-muted-foreground">
            {t(children)}
        </p>
    );
}

function PageStateAddress({ children }: Children) {
    return (
        <code className="rounded-[5px] bg-secondary px-1.5 py-px font-mono text-base [overflow-wrap:anywhere] text-foreground">
            {t(children)}
        </code>
    );
}

function PageStateActions({ children }: Children) {
    return <div className="mt-2 flex flex-wrap justify-center gap-2">{t(children)}</div>;
}

function PageStateEnterKey() {
    return <Kbd className="border-current/40 text-current phone:hidden">↵</Kbd>;
}

function PageStateSection({ children }: Children) {
    return <div className="mt-6 w-full min-w-0 text-start">{t(children)}</div>;
}

function PageStateOptions({ title, children }: { title: string } & Children) {
    return (
        <div className="mt-4 grid w-[min(520px,100%)] gap-2 text-start">
            <h2 className="m-0 text-[15px] font-semibold tracking-[-.01em]">{t(title)}</h2>
            <div className="grid divide-y divide-border overflow-hidden rounded-2xl border border-border bg-card shadow-[0_1px_2px_rgb(0_0_0/.04)]">
                {t(children)}
            </div>
        </div>
    );
}

function PageStateOption({
    icon,
    title,
    detail,
    onClick,
}: {
    icon: IconSvgElement;
    title: string;
    detail: string;
    onClick: () => void;
}) {
    return (
        <button
            type="button"
            onClick={onClick}
            className="group flex w-full cursor-pointer items-center gap-3 px-3.5 py-3 text-start -outline-offset-2 hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring"
        >
            <span className="grid size-9 flex-none place-items-center rounded-[10px] bg-[color-mix(in_oklab,var(--h)_14%,var(--card))] text-[color-mix(in_oklab,var(--h)_75%,var(--foreground))]">
                <HugeiconsIcon icon={icon} className="size-[18px]" />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
                <b className="font-semibold">{t(title)}</b>
                <span className="text-xs leading-[1.45] text-muted-foreground">{t(detail)}</span>
            </span>
            <HugeiconsIcon
                icon={ArrowRight01Icon}
                className="size-4 flex-none text-muted-foreground motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
            />
        </button>
    );
}

function PageStateDetails({ lines, children }: { lines: string[] } & Children) {
    return (
        <details className="w-[min(520px,100%)] text-start text-sm">
            <summary className="cursor-pointer py-1 text-muted-foreground hover:text-foreground">
                {t('Error details')}
            </summary>
            <div className="mt-1.5 grid justify-items-start gap-2.5 rounded-xl border border-border bg-background p-3">
                <div className="font-mono text-[11.5px] leading-[1.75] [overflow-wrap:anywhere] whitespace-pre-wrap text-foreground">
                    {lines.join('\n')}
                </div>
                {t(children)}
            </div>
        </details>
    );
}

function PageStateNote({ children }: Children) {
    return <span className="mt-3 text-xs text-muted-foreground">{t(children)}</span>;
}

function PageStateLink({ children, onClick }: { onClick: () => void } & Children) {
    return (
        <button type="button" onClick={onClick} className="tap-area cursor-pointer underline">
            {t(children)}
        </button>
    );
}

export {
    PageState,
    PageStateActions,
    PageStateAddress,
    PageStateDetails,
    PageStateEnterKey,
    PageStateLink,
    PageStateNote,
    PageStateOption,
    PageStateOptions,
    PageStateSection,
    PageStateText,
};
