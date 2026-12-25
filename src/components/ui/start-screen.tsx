import { Idea01Icon, Tick02Icon } from '@hugeicons/core-free-icons';
import { HugeiconsIcon } from '@hugeicons/react';
import { useParams } from '@tanstack/react-router';

import { LogoMark } from '@/components/ui/sidebar';
import { findTool, TOOL_TOTAL } from '@/lib/catalog';
import { firstNow, firstSizes } from '@/lib/first-paint';
import { tipAt } from '@/lib/start-tips';
import { t } from '@/lib/language';

const FACTS = [`${TOOL_TOTAL} free tools`, 'No account needed', 'Files stay on your device'];

export function StartScreen() {
    const { toolId = '' } = useParams({ strict: false });
    const tool = findTool(toolId)?.tool.name;
    return (
        <div
            aria-hidden
            data-slot="start-screen"
            className="pointer-events-none fixed inset-0 z-[100] grid place-items-center px-6 text-center text-foreground"
        >
            <div data-slot="start-brand" className="grid justify-items-center text-primary">
                <LogoMark size="start" />
                <span
                    data-slot="start-name"
                    className="mt-5 text-[28px] leading-tight font-semibold tracking-[-.045em] text-foreground"
                >
                    {t('DevTools')}
                </span>
                <span data-slot="start-name" className="mt-1.5 text-md text-muted-foreground">
                    {t('Small jobs, done in your browser')}
                </span>
                <span
                    data-slot="start-line"
                    className="mt-6 h-[3px] w-40 overflow-hidden rounded-full bg-[color-mix(in_oklab,var(--primary)_18%,transparent)]"
                >
                    <span className="block h-full w-[45%] rounded-full bg-primary" />
                </span>
                <span data-slot="start-more" className="mt-3 text-sm text-muted-foreground">
                    {tool ? (
                        <>
                            {t('Opening')}{' '}
                            <b className="font-semibold text-foreground">{t(tool)}</b>
                        </>
                    ) : (
                        t('Getting your tools ready')
                    )}
                </span>
            </div>
            <div
                data-slot="start-more"
                className="absolute inset-x-6 bottom-[max(28px,6%)] grid justify-items-center gap-3.5 text-sm text-muted-foreground"
            >
                <span className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5">
                    {FACTS.map((fact) => (
                        <span key={fact} className="inline-flex items-center gap-1.5">
                            <HugeiconsIcon icon={Tick02Icon} className="size-4 text-primary" />
                            {t(fact)}
                        </span>
                    ))}
                </span>
                <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1.5">
                    <HugeiconsIcon icon={Idea01Icon} className="size-4 flex-none text-primary" />
                    {t(tipAt(firstNow(), firstSizes().startsWith('phone')))}
                </span>
            </div>
        </div>
    );
}
