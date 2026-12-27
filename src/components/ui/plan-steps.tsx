import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { t } from '@/lib/language';

export type PlanStepLine = {
    key: number;
    depth: number;
    name: string;
    target?: string;
    details: string[];
    figures: string[];
    percent?: number;
    heaviest?: boolean;
    skipped?: boolean;
};

const INDENT = 18;
const DEEPEST = 12;

function PlanStep({ step }: { step: PlanStepLine }) {
    return (
        <li
            className={cn('border-b border-border px-5 py-2.5', step.heaviest && 'bg-warning-soft')}
        >
            <div
                className="grid min-w-0 gap-1"
                style={{ paddingInlineStart: Math.min(step.depth, DEEPEST) * INDENT }}
            >
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <b className={cn('font-semibold', step.skipped && 'text-muted-foreground')}>
                        {step.name}
                    </b>
                    {step.target ? (
                        <span className="font-mono text-xs wrap-anywhere text-muted-foreground">
                            {step.target}
                        </span>
                    ) : null}
                    {step.heaviest ? <Badge tone="warning">{t('Heaviest step')}</Badge> : null}
                    {step.skipped ? <Badge>{t('Never run')}</Badge> : null}
                </div>
                {step.percent === undefined ? null : (
                    <div className="flex items-center gap-2.5">
                        <div
                            role="meter"
                            aria-label={t('Share of the whole query')}
                            aria-valuenow={step.percent}
                            aria-valuemin={0}
                            aria-valuemax={100}
                            className="h-1.5 max-w-[320px] min-w-0 flex-1 overflow-hidden rounded-full bg-secondary"
                        >
                            <div
                                className={cn(
                                    'h-full rounded-full',
                                    step.heaviest ? 'bg-warning' : 'bg-primary',
                                )}
                                style={{ width: `${step.percent}%` }}
                            />
                        </div>
                        <span className="text-xs text-muted-foreground tabular-nums">
                            {step.percent}%
                        </span>
                    </div>
                )}
                {step.figures.length ? (
                    <span className="text-xs text-muted-foreground tabular-nums">
                        {step.figures.map((figure) => t(figure)).join(' · ')}
                    </span>
                ) : null}
                {step.details.map((detail, at) => (
                    <code
                        key={at}
                        dir="ltr"
                        className="font-mono text-xs wrap-anywhere text-muted-foreground"
                    >
                        {detail}
                    </code>
                ))}
            </div>
        </li>
    );
}

function PlanSteps({ steps }: { steps: PlanStepLine[] }) {
    return (
        <ol aria-label={t('Steps of the plan')} className="bg-card text-sm">
            {steps.map((step) => (
                <PlanStep key={step.key} step={step} />
            ))}
        </ol>
    );
}

export { PlanSteps };
