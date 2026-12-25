import { AlertCircleIcon, CheckmarkCircle02Icon } from '@hugeicons/core-free-icons';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Button } from '@/components/ui/button';
import { CodeText, CopyButton, PaneRow, StatusNote } from '@/components/ui/code';
import { ControlRow, FormPanel, ResultPanel, StackedPanels } from '@/components/ui/figures';
import { FormGroup, FormHeading } from '@/components/ui/form-fields';
import { Input } from '@/components/ui/input';
import { ResultEmpty } from '@/components/ui/result-empty';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { Text } from '@/components/ui/typography';
import { ValidInput } from '@/components/ui/valid-input';
import { BarSpacer, InspectorField, InspectorSettings } from '@/components/ui/workspace';
import { useHydrated } from '@/hooks/use-hydrated';
import { problemOf, useToolRun } from '@/hooks/use-tool-run';
import { DEV_BUILD_GUIDES } from '@/lib/dev-guides';
import { downloadText } from '@/lib/download';
import { formatProblem } from '@/lib/field-rules';
import { ownFields } from '@/lib/tool-settings';
import { useToolValuesStore, type ToolValue } from '@/stores/tool-values';
import { toolDefinition } from '@/tools/index';
import { cronHelper, cronLines, cronReport, dayField, parseCron } from '@/tools/dev/cron';
import { t } from '@/lib/language';

const ID = 'cron-expression-helper';
const NO_VALUES: Record<string, ToolValue> = {};
const PRESETS = [
    ['Every hour', '0 * * * *'],
    ['Weekdays 9:00', '0 9 * * 1-5'],
    ['Every 15 min', '*/15 * * * *'],
    ['Monthly', '0 0 1 * *'],
] as const;
const FIELD_LABELS = ['Minute', 'Hour', 'Day of month', 'Month'];
const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const STATES: ToolStates = {
    work: { title: 'Listing the next runs', steps: [{ label: 'Check the dates', seconds: 1 }] },
    error: { title: 'Check the schedule', detail: 'One of the fields can’t be used.' },
    warning: { title: 'Runs very often', detail: 'Every minute is 1,440 runs a day.' },
};

type Attempt<Result> = { value?: Result; problem?: { title: string; detail: string } };

const NOT_YET: Attempt<ReturnType<typeof cronReport>> = {};

const attempt = <Result,>(work: () => Result): Attempt<Result> => {
    try {
        return { value: work() };
    } catch (error) {
        return { problem: problemOf(error) };
    }
};

const dayOf = (index: number) => (index + 1) % 7;

export function DevCronPage({ title = 'Cron expression helper', tasks, state }: PageTypeProps) {
    const saved = useToolValuesStore((store) => store.tools[ID] ?? NO_VALUES);
    const set = useToolValuesStore((store) => store.set);
    const hydrated = useHydrated();
    const run = useToolRun(toolDefinition(ID), null, saved);
    const { expression, format, runs, zone, after } = cronHelper.options.parse(run.options);
    const report = hydrated
        ? attempt(() => cronReport(expression, { runs, zone, after }))
        : NOT_YET;
    const cron = attempt(() => parseCron(expression)).value;
    const parts = cron?.fields ?? expression.trim().split(/\s+/);
    const days = DAYS.filter((_, index) => cron?.sets[4]?.has(dayOf(index)));
    const choose = (next: string) => set(ID, 'expression', next);
    const write = (index: number, value: string) =>
        choose(
            Array.from({ length: 5 }, (_, at) =>
                at === index ? value.replace(/\s+/g, '') || '*' : parts[at] || '*',
            ).join(' '),
        );
    const lines = report.value ? cronLines(report.value.cron, format) : [];
    const problem = report.problem;
    const zoneProblem = formatProblem('zone', zone);
    const controls = (
        <>
            <FormHeading
                title="Needed"
                detail={t('{{a}} of 1 done', { a: report.value ? 1 : 0 })}
                progress={report.value ? 100 : 0}
            />
            <InspectorField label="Cron expression">
                <ValidInput
                    field={{ key: 'expression', l: 'Cron expression', k: 'text' }}
                    value={expression}
                    needed
                    problem={zoneProblem ? undefined : problem?.detail}
                    placeholder="0 9 * * 1-5"
                    onSave={(next) => set(ID, 'expression', next)}
                />
            </InspectorField>
            {FIELD_LABELS.map((label, index) => (
                <InspectorField key={label} label={label} inline>
                    <Input
                        width="full"
                        value={expression.trim() ? (parts[index] ?? '') : ''}
                        placeholder="*"
                        onChange={(event) => write(index, event.target.value)}
                        aria-label={label}
                    />
                </InspectorField>
            ))}
            <InspectorField label="Day of week">
                <ToggleGroup
                    type="multiple"
                    value={days}
                    onValueChange={(next) =>
                        write(4, dayField(next.map((day) => dayOf(DAYS.indexOf(day)))))
                    }
                    aria-label={t('Day of week')}
                >
                    {DAYS.map((day) => (
                        <ToggleGroupItem key={day} value={day} aria-label={day}>
                            {day.slice(0, 2)}
                        </ToggleGroupItem>
                    ))}
                </ToggleGroup>
            </InspectorField>
            <FormGroup>
                <FormHeading title="Optional" detail="change only what you need" />
                {ownFields(ID)
                    .filter((field) => ['zone', 'runs'].includes(field.key))
                    .map((field) => (
                        <InspectorField key={field.key} label={field.l} inline>
                            <ValidInput
                                field={field}
                                value={saved[field.key] ?? (field.key === 'runs' ? runs : zone)}
                                placeholder={field.key === 'zone' ? t('Asia/Dhaka') : undefined}
                                inputMode={field.key === 'runs' ? 'numeric' : undefined}
                                onSave={(next) => set(ID, field.key, next)}
                            />
                        </InspectorField>
                    ))}
            </FormGroup>
        </>
    );
    const result = report.value ? (
        <ResultPanel>
            {lines.map((line) => (
                <CodeText key={line} size={lines.length === 1 ? 'lg' : undefined}>
                    {line}
                </CodeText>
            ))}
            <Text size="lg">{report.value.words}</Text>
            <InspectorField label={t('Next runs, {{a}}', { a: report.value.zone })}>
                {report.value.runs.length ? (
                    report.value.runs.map((at) => <CodeText key={at}>{at}</CodeText>)
                ) : (
                    <Text tone="muted">{t('It never runs in the next 8 years')}</Text>
                )}
            </InspectorField>
            <ControlRow>
                <ToggleGroup
                    type="single"
                    value={format}
                    aria-label={t('Format')}
                    onValueChange={(next) => {
                        if (next) set(ID, 'format', next);
                    }}
                >
                    <ToggleGroupItem value="cron">{t('Cron')}</ToggleGroupItem>
                    <ToggleGroupItem value="systemd">{t('systemd')}</ToggleGroupItem>
                    <ToggleGroupItem value="GitHub Actions">{t('GitHub Actions')}</ToggleGroupItem>
                </ToggleGroup>
                <CopyButton text={lines.join('\n')} />
            </ControlRow>
        </ResultPanel>
    ) : (
        <ResultEmpty
            title={expression.trim() && problem ? problem.title : 'The schedule will appear here'}
            hint={
                expression.trim() && problem
                    ? problem.detail
                    : 'Pick a preset, or type a cron expression in Settings'
            }
        />
    );
    return (
        <ToolWorkspace
            history={[{ label: 'Change the schedule', kind: 'setting', minutesAgo: 3 }]}
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            run={run}
            idle={!report.value}
            guide={DEV_BUILD_GUIDES[ID]}
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    {
                        label: 'Schedule',
                        onSelect: () => {
                            if (lines.length)
                                downloadText(
                                    format === 'systemd'
                                        ? 'schedule.timer'
                                        : format === 'cron'
                                          ? 'crontab.txt'
                                          : 'schedule.yaml',
                                    `${lines.join('\n')}\n`,
                                );
                        },
                    },
                ],
            }}
            settingsFirst
            settingsRight
            optionsRight
            options={
                <>
                    <StatusNote>{t('Presets')}</StatusNote>
                    <ControlRow>
                        {PRESETS.map(([label, schedule]) => (
                            <Button
                                key={label}
                                size="field"
                                aria-pressed={schedule === expression.trim()}
                                onClick={() => choose(schedule)}
                            >
                                {label}
                            </Button>
                        ))}
                    </ControlRow>
                </>
            }
            inspectorLabel="Settings"
            inspector={(size) =>
                size === 'phone' ? undefined : <InspectorSettings>{controls}</InspectorSettings>
            }
            main={(size) =>
                size === 'phone' ? (
                    <StackedPanels>
                        {result}
                        <FormPanel>{controls}</FormPanel>
                    </StackedPanels>
                ) : (
                    <PaneRow>{result}</PaneRow>
                )
            }
            status={
                <>
                    {report.value ? (
                        <StatusNote tone="success" icon={CheckmarkCircle02Icon}>
                            {t('Valid')}
                        </StatusNote>
                    ) : expression.trim() && problem ? (
                        <StatusNote tone="danger" icon={AlertCircleIcon}>
                            {t('Check the fields')}
                        </StatusNote>
                    ) : null}
                    <BarSpacer />
                    <StatusNote>{t('Updates as you change it')}</StatusNote>
                </>
            }
        />
    );
}
