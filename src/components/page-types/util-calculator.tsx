import { ChmodGrid } from '@/components/page-types/chmod-grid';
import { LifeCountdown } from '@/components/page-types/life-countdown';
import type { PageTypeProps } from '@/components/page-types/page-type-props';
import { ScientificCalculator } from '@/components/page-types/scientific-calculator';
import { ToolWorkspace, type ToolStates } from '@/components/shell/tool-workspace';
import { StatusNote } from '@/components/ui/code';
import { FormResult } from '@/components/ui/tool-settings';
import { useToolIdentity } from '@/hooks/use-tool-identity';
import { settingsFor } from '@/lib/tool-settings';
import { t } from '@/lib/language';

const SCHEDULES = new Set([
    'loan-calculator',
    'emi-calculator',
    'mortgage-calculator',
    'compound-interest',
    'revenue-calculator',
    'sip-calculator',
    'vesting-schedule',
    'funding-round-calculator',
    'cap-table-calculator',
    'runway-calculator',
    'unit-economics-calculator',
]);

const CHARTS = new Set([
    'cap-table-calculator',
    'revenue-calculator',
    'runway-calculator',
    'unit-economics-calculator',
]);

const STATES: ToolStates = {
    work: { title: 'Working it out', steps: [{ label: 'Calculate', seconds: 1 }] },
    error: { title: 'Check the inputs', detail: 'One of the values can’t be read as a number.' },
    warning: { title: 'Unusual values', detail: 'The result uses what you typed.' },
};

export function UtilCalculatorPage({ title = 'Calculator', tasks, state }: PageTypeProps) {
    const id = useToolIdentity()?.id ?? 'loan-calculator';
    const fields = settingsFor(id, 'util-calc')?.f ?? [];
    const pro = id === 'scientific-calculator-pro';
    const scientific = pro || id === 'scientific-calculator';
    const chmod = id === 'chmod-calculator';
    const life = id === 'life-countdown';
    const schedule = SCHEDULES.has(id);
    return (
        <ToolWorkspace
            state={state}
            states={STATES}
            title={title}
            tasks={tasks ?? [{ label: title }]}
            settingsRight
            formless={scientific || chmod}
            guide={
                scientific
                    ? {
                          steps: [
                              'Type an expression, or press the keys',
                              pro
                                  ? 'Pick DEG, RAD or GRAD on the display; 2nd shows the inverse and extra functions'
                                  : 'Pick DEG or RAD on the display for sin, cos and tan',
                              'Press = for the answer; Ans keeps it for the next sum',
                              'Use M+, M−, MR and MC to keep a running total',
                              ...(pro
                                  ? [
                                        'Set Number format for fixed decimals, scientific or engineering notation',
                                    ]
                                  : []),
                          ],
                          tip: 'Enter is =, Backspace deletes the last key and Esc clears.',
                      }
                    : chmod
                      ? undefined
                      : life
                        ? {
                              steps: [
                                  'Enter your birth date',
                                  'Pick UN average and choose your country and sex, or pick My own and enter the years',
                                  'Watch the days, hours, minutes and seconds count down; time after your own estimate counts up as bonus time',
                                  'Set As of to see the days left on one date instead of the live clock',
                              ],
                              tip: 'The UN average is for everyone your age in that country. It knows nothing about your health.',
                          }
                        : {
                              steps: [
                                  t('Enter {{a}}', {
                                      a: fields.map((field) => t(field.l).toLowerCase()).join(', '),
                                  }),
                                  'The result updates as you type',
                                  schedule
                                      ? 'Copy the result, or download the table as CSV'
                                      : 'Copy the result, or download it as text',
                              ],
                          }
            }
            formResult={
                scientific
                    ? (size) => <ScientificCalculator pro={pro} phone={size === 'phone'} />
                    : chmod
                      ? (size) => (
                            <FormResult phone={size === 'phone'}>
                                <ChmodGrid />
                            </FormResult>
                        )
                      : life
                        ? (size) => <LifeCountdown phone={size === 'phone'} />
                        : undefined
            }
            mainAction={{
                label: 'Download',
                menuLabel: 'Download options',
                items: [
                    ...(schedule ? [{ label: 'Table as CSV' }] : []),
                    ...(CHARTS.has(id) ? [{ label: 'Chart as PNG' }] : []),
                    { label: 'Result as text' },
                ],
            }}
            main={null}
            status={<StatusNote>{t('Updates as you type')}</StatusNote>}
        />
    );
}
