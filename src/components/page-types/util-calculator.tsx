import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ChmodGrid } from '@/components/page-types/chmod-grid';
import { ScientificCalculator } from '@/components/page-types/scientific-calculator';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { Pane, PaneRow, Placeholder, StatusNote, CopyButton } from '@/components/ui/code';
import { DataTable } from '@/components/ui/data-table';
import {
    Figure,
    FormPanel,
    ResultPanel,
    ShareBar,
    StackedPanels,
    Stat,
    StatGrid,
} from '@/components/ui/figures';
import { Input } from '@/components/ui/input';
import { FormResult } from '@/components/ui/tool-settings';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { BarSpacer, InspectorField } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { EXAMPLE_TOOLS, settingsFor } from '@/lib/tool-settings';
import type { HistorySeed } from '@/lib/tool-history';

const FIELDS = [
    { label: 'Amount', value: '250,000' },
    { label: 'Interest, % a year', value: '6.5' },
    { label: 'Term', value: '25 years' },
];

function fieldList(filled: boolean) {
    return FIELDS.map((field) => (
        <InspectorField key={field.label} label={field.label}>
            <Input width="full" defaultValue={filled ? field.value : ''} aria-label={field.label} />
        </InspectorField>
    ));
}

const STATES: ToolStates = {
    empty: (
        <PaneRow>
            <Pane width="form">
                <FormPanel>{fieldList(false)}</FormPanel>
            </Pane>
            <Placeholder tone="centered">
                Enter an amount, rate and term to see the monthly payment
            </Placeholder>
        </PaneRow>
    ),
    work: {
        title: 'Building the schedule',
        steps: [{ label: 'Work out 360 payments', seconds: 1, total: 360, unit: 'payments' }],
    },
    error: {
        title: 'Rate looks wrong',
        detail: '650% a year is probably 6.5%. The result uses what you typed.',
        action: 'Use 6.5%',
    },
    warning: { title: 'Very long term', detail: '40+ years: the interest is more than the loan.' },
};

const OWN_STATES: ToolStates = {
    work: { title: 'Working it out', steps: [{ label: 'Calculate', seconds: 1 }] },
    error: { title: 'Check the inputs', detail: 'One of the values can’t be read as a number.' },
    warning: {
        title: 'Unusual values',
        detail: 'Some inputs are far outside the usual range; the result uses what you typed.',
    },
};

const FORM = (
    <FormPanel>
        {fieldList(true)}
        <InspectorField label="Payments">
            <ToggleGroup type="single" defaultValue="monthly" aria-label="Payments">
                <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
                <ToggleGroupItem value="weekly">Weekly</ToggleGroupItem>
            </ToggleGroup>
        </InspectorField>
    </FormPanel>
);

function result(withTable: boolean) {
    return (
        <ResultPanel>
            <Figure label="Monthly payment" value="1,688.02" />
            <StatGrid>
                <Stat label="Total interest" value="256,406" />
                <Stat label="Total paid" value="506,406" />
            </StatGrid>
            <ShareBar
                parts={[
                    { label: 'Principal', share: 49, color: '#85b7eb' },
                    { label: 'Interest', share: 51, color: '#ef9f27' },
                ]}
            />
            {withTable ? (
                <DataTable
                    separated
                    columns={['Year', 'Principal', 'Interest', 'Balance']}
                    rows={[
                        ['1', '4,111', '16,145', '245,889'],
                        ['2', '4,387', '15,869', '241,502'],
                    ]}
                />
            ) : null}
        </ResultPanel>
    );
}

const HISTORY: HistorySeed[] = [
    { label: 'Loan 250,000', kind: 'edit', minutesAgo: 15 },
    { label: 'Rate 6.5%', kind: 'edit', minutesAgo: 14 },
    { label: '30 years', kind: 'setting', minutesAgo: 13 },
    { label: 'Monthly payments', kind: 'setting', minutesAgo: 2 },
];

export function UtilCalculatorPage({ title = 'Loan calculator', tasks, state }: PageTypeProps) {
    const identity = useToolIdentity();
    const example = !identity || identity.id === EXAMPLE_TOOLS['util-calc'];
    const own = identity ? settingsFor(identity.id, identity.pageType) : undefined;
    return (
        <ToolWorkspace
            history={
                example ? HISTORY : [{ label: 'Enter the values', kind: 'edit', minutesAgo: 3 }]
            }
            state={state}
            states={example ? STATES : OWN_STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            formless={identity?.id === 'utility-scientific' || identity?.id === 'chmod-calc'}
            guide={
                identity?.id === 'utility-scientific'
                    ? {
                          steps: [
                              'Type an expression, or press the keys',
                              'Pick DEG or RAD on the display for sin, cos and tan',
                              'Press = for the answer; Ans keeps it for the next sum',
                              'Use M+, M−, MR and MC to keep a running total',
                          ],
                          tip: 'Enter is =, Backspace deletes the last key and Esc clears.',
                      }
                    : own && identity?.id !== 'chmod-calc'
                      ? {
                            steps: [
                                `Enter ${own.f.map((field) => field.l.toLowerCase()).join(', ')}`,
                                'The result updates as you type',
                                'Copy the result, or download it as text',
                            ],
                        }
                      : undefined
            }
            formResult={
                identity?.id === 'utility-scientific'
                    ? (size) => <ScientificCalculator phone={size === 'phone'} />
                    : identity?.id === 'chmod-calc'
                      ? (size) => (
                            <FormResult phone={size === 'phone'}>
                                <ChmodGrid />
                            </FormResult>
                        )
                      : undefined
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: example
                    ? [{ label: 'Schedule as CSV' }, { label: 'Summary as text' }]
                    : [{ label: 'Result as text' }],
            }}
            main={(size) =>
                size === 'phone' ? (
                    <StackedPanels>
                        {result(false)}
                        {FORM}
                    </StackedPanels>
                ) : (
                    <PaneRow>
                        <Pane width="form">{FORM}</Pane>
                        {result(size === 'desktop')}
                    </PaneRow>
                )
            }
            status={
                example ? (
                    <>
                        <StatusNote>Updates as you type</StatusNote>
                        <BarSpacer />
                        <CopyButton label="Copy result" />
                    </>
                ) : (
                    <StatusNote>Updates as you type</StatusNote>
                )
            }
        />
    );
}
