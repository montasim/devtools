import { CodeSurface } from '@/components/ui/code';
import { FindingList } from '@/components/ui/findings';
import { PlanSteps } from '@/components/ui/plan-steps';
import { t } from '@/lib/language';
import { countOf } from '@/lib/text-tools';
import type { PlanReport, PlanStep } from '@/tools/dev/query-plan';

const number = (value: number) =>
    value.toLocaleString('en', { maximumFractionDigits: value < 10 ? 2 : value < 100 ? 1 : 0 });

function figures(step: PlanStep, measured: boolean) {
    const { actualRows, rows, own, time, cost, loops } = step;
    return [
        measured && own !== undefined && !step.never && t('{{a}} ms here', { a: number(own) }),
        time !== undefined && time !== own && t('{{a}} ms with its steps', { a: number(time) }),
        !measured && cost !== undefined && t('cost {{a}}', { a: number(cost) }),
        actualRows !== undefined && !step.never && t(countOf(actualRows, 'row')),
        rows !== undefined && t('expected rows: {{a}}', { a: number(rows) }),
        loops !== undefined && loops > 1 && t('run {{a}} times', { a: number(loops) }),
    ].filter((figure): figure is string => Boolean(figure));
}

export function QueryPlanView({ result }: { result: unknown }) {
    const plan = result as PlanReport;
    return (
        <CodeSurface pad="none">
            <FindingList findings={plan.hints} />
            <PlanSteps
                steps={plan.steps.map((step) => ({
                    key: step.id,
                    depth: step.depth,
                    name: step.name,
                    target: step.target,
                    details: step.details,
                    figures: figures(step, plan.measured),
                    percent: step.share === undefined ? undefined : Math.round(step.share * 100),
                    heaviest: step.id === plan.heaviest,
                    skipped: step.never,
                }))}
            />
        </CodeSurface>
    );
}
