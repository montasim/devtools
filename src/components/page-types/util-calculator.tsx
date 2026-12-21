import { useState } from 'react';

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
import { BarSpacer, InspectorField, InspectorSettings } from '@/components/ui/workspace';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { EXAMPLE_TOOLS, settingsFor } from '@/lib/tool-settings';
import type { HistorySeed } from '@/lib/tool-history';

const FIELDS = [
    { label: 'Amount', value: '250,000' },
    { label: 'Interest, % a year', value: '6.5' },
    { label: 'Term', value: '25 years' },
];

type Loan = { fields: string[]; period: string };
type SetLoan = (next: Loan) => void;

function fieldList(loan: Loan, setLoan: SetLoan) {
    return FIELDS.map((field, index) => (
        <InspectorField key={field.label} label={field.label}>
            <Input
                width="full"
                aria-label={field.label}
                value={loan.fields[index]}
                onChange={(event) =>
                    setLoan({
                        ...loan,
                        fields: loan.fields.map((old, at) =>
                            at === index ? event.target.value : old,
                        ),
                    })
                }
            />
        </InspectorField>
    ));
}

const num = (text: string) => Number.parseFloat(text.replace(/[^\d.]/g, ''));
const whole = (value: number) => Math.round(value).toLocaleString('en-US');
const cents = (value: number) =>
    value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function schedule(loan: Loan) {
    const [principal, rate, years] = loan.fields.map(num);
    const perYear = loan.period === 'weekly' ? 52 : 12;
    const count = Math.round(years * perYear);
    if (!(principal > 0) || !(rate >= 0) || !(count > 0)) return undefined;
    const r = rate / 100 / perYear;
    const each = r ? (principal * r) / (1 - (1 + r) ** -count) : principal / count;
    const rows: string[][] = [];
    let balance = principal;
    for (let year = 1; year <= Math.min(2, Math.ceil(count / perYear)); year++) {
        let paid = 0;
        let interest = 0;
        for (let i = 0; i < perYear && balance > 0.005; i++) {
            const due = balance * r;
            const part = Math.min(each - due, balance);
            interest += due;
            paid += part;
            balance -= part;
        }
        rows.push([String(year), whole(paid), whole(interest), whole(balance)]);
    }
    const total = each * count;
    const share = Math.round((principal / total) * 100);
    return { each, total, interest: total - principal, share, rows };
}

function summary(loan: Loan) {
    const plan = schedule(loan);
    if (!plan) return '';
    const period = loan.period === 'weekly' ? 'Weekly' : 'Monthly';
    return [
        `Loan ${loan.fields[0]} at ${loan.fields[1]}% a year for ${loan.fields[2]}`,
        `${period} payment: ${cents(plan.each)}`,
        `Total interest: ${whole(plan.interest)}`,
        `Total paid: ${whole(plan.total)}`,
    ].join('\n');
}

function blankState(blank: Loan, setBlank: SetLoan) {
    return (
        <PaneRow>
            {result(blank, false)}
            <Pane width="form">
                <FormPanel>{fieldList(blank, setBlank)}</FormPanel>
            </Pane>
        </PaneRow>
    );
}

const STATES: ToolStates = {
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

function controls(loan: Loan, setLoan: SetLoan) {
    return (
        <>
            {fieldList(loan, setLoan)}
            <InspectorField label="Payments">
                <ToggleGroup
                    type="single"
                    value={loan.period}
                    onValueChange={(period) => setLoan({ ...loan, period })}
                    aria-label="Payments"
                >
                    <ToggleGroupItem value="monthly">Monthly</ToggleGroupItem>
                    <ToggleGroupItem value="weekly">Weekly</ToggleGroupItem>
                </ToggleGroup>
            </InspectorField>
        </>
    );
}

function form(loan: Loan, setLoan: SetLoan) {
    return <FormPanel>{controls(loan, setLoan)}</FormPanel>;
}

function result(loan: Loan, withTable: boolean) {
    const plan = schedule(loan);
    const label = loan.period === 'weekly' ? 'Weekly payment' : 'Monthly payment';
    if (!plan) {
        return (
            <Placeholder tone="centered">
                Enter an amount, rate and term to see the {label.toLowerCase()}
            </Placeholder>
        );
    }
    return (
        <ResultPanel>
            <Figure label={label} value={cents(plan.each)} />
            <StatGrid>
                <Stat label="Total interest" value={whole(plan.interest)} />
                <Stat label="Total paid" value={whole(plan.total)} />
            </StatGrid>
            <ShareBar
                parts={[
                    { label: 'Principal', share: plan.share, color: '#85b7eb' },
                    { label: 'Interest', share: 100 - plan.share, color: '#ef9f27' },
                ]}
            />
            {withTable ? (
                <DataTable
                    separated
                    columns={['Year', 'Principal', 'Interest', 'Balance']}
                    rows={plan.rows}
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
    const [loan, setLoan] = useState<Loan>({
        fields: FIELDS.map((field) => field.value),
        period: 'monthly',
    });
    const [blank, setBlank] = useState<Loan>({ fields: FIELDS.map(() => ''), period: 'monthly' });
    return (
        <ToolWorkspace
            history={
                example ? HISTORY : [{ label: 'Enter the values', kind: 'edit', minutesAgo: 3 }]
            }
            state={state}
            states={example ? { ...STATES, empty: blankState(blank, setBlank) } : OWN_STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            canUndo
            settingsRight
            inspector={(size) =>
                size === 'phone' ? undefined : (
                    <InspectorSettings>{controls(loan, setLoan)}</InspectorSettings>
                )
            }
            keepInspector
            formless={
                identity?.id === 'scientific-calculator' || identity?.id === 'chmod-calculator'
            }
            guide={
                identity?.id === 'scientific-calculator'
                    ? {
                          steps: [
                              'Type an expression, or press the keys',
                              'Pick DEG or RAD on the display for sin, cos and tan',
                              'Press = for the answer; Ans keeps it for the next sum',
                              'Use M+, M−, MR and MC to keep a running total',
                          ],
                          tip: 'Enter is =, Backspace deletes the last key and Esc clears.',
                      }
                    : own && identity?.id !== 'chmod-calculator'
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
                identity?.id === 'scientific-calculator'
                    ? (size) => <ScientificCalculator phone={size === 'phone'} />
                    : identity?.id === 'chmod-calculator'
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
                        {result(loan, false)}
                        {form(loan, setLoan)}
                    </StackedPanels>
                ) : (
                    <PaneRow>{result(loan, size === 'desktop')}</PaneRow>
                )
            }
            status={
                example ? (
                    <>
                        <StatusNote>Updates as you type</StatusNote>
                        <BarSpacer />
                        <CopyButton label="Copy result" text={summary(loan)} />
                    </>
                ) : (
                    <StatusNote>Updates as you type</StatusNote>
                )
            }
        />
    );
}
