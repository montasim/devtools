import { utilityFields } from '@/features/everyday/engine';
import {
    EVERYDAY_SPECS,
    everydayId,
    isBarcode,
    isLiveClock,
    isRandomUtility,
    type EverydaySlug,
} from '@/features/everyday/specs';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import type { Guide } from '../guides';

const tips: Partial<Record<EverydaySlug, string>> = {
    margin: 'Margin divides profit by selling price. Markup divides profit by cost.',
    markup: 'Enter a negative markup for a price below cost.',
    'break-even':
        'Enter fixed costs for the period you are analyzing. The whole-unit result rounds up so it covers those costs.',
    revenue:
        'The monthly growth rate compounds from the current month. CSV includes each future month.',
    commission: 'Base pay and sales should refer to the same period.',
    roas: 'Use revenue attributable to the same ads and period as your spend.',
    'conversion-rate':
        'Count conversion events for the same period and audience. Multiple conversions per visitor can yield a rate above 100%.',
    ctr: 'Use the clicks and impressions from the same campaign and date range.',
    cpm: 'Use the amount spent on the impressions being measured.',
    cpc: 'Use the amount spent on the clicks being measured.',
    scientific:
        'Use ^ for powers, ! for factorials, root(27, 3) for an nth root, nCr(10, 3) for combinations, ans for the last answer, and mem for the stored value.',
    duration:
        'Use HH:MM:SS, seconds, 1h 30m or PT1H30M. Add or subtract with signs or put one duration on each line.',
    'time-calculator': 'Use HH:MM:SS, seconds, compact units like 1h 30m, or an ISO duration.',
    'relative-time':
        'Both times are in UTC. Month and year wording use approximate 30-day months and 365-day years.',
    'working-days':
        'Holidays can be separated by commas or new lines. A weekend holiday is counted once as a weekend.',
    age: 'For leap-day birthdays, February 28 is used in non-leap years.',
    bmi: 'The categories are the CDC’s adult screening ranges. The calculation uses the unrounded BMI for categorization.',
    tdee: 'The Mifflin–St Jeor formula estimates resting energy. A negative adjustment reduces the estimate and a positive adjustment increases it.',
    mortgage:
        'Enter annual taxes and insurance to add them to monthly principal and interest. The amortization schedule tracks the loan balance separately.',
    compound:
        'The projection assumes a constant rate and end-of-month contributions. A partial year is measured to the nearest month.',
    'running-pace':
        'Race projections keep the selected pace constant. In Pace mode, enter distance and elapsed time.',
    'number-words':
        'Enter up to 18 whole-number digits and up to eight decimal digits. Each decimal digit is read individually.',
    'amount-words': 'Use a period for the decimal point and up to two minor-unit digits.',
    'unit-price':
        'Compare packs with compatible units. Pieces, mass and volume are treated as different quantities.',
    barcode:
        'Code 128 accepts printable ASCII. Code 39 uses uppercase letters, digits, and selected punctuation.',
    'ean-13': 'Enter 12 digits to calculate the check digit or 13 digits to validate it.',
    'upc-a': 'Enter 11 digits to calculate the check digit or 12 digits to validate it.',
};
const fieldsHelp: Record<string, string> = {
    'Barcode content':
        'Enter the text or digits to encode. Changing the barcode format changes the expected input.',
    Expression:
        'Type an arithmetic expression or use the keypad. Select Calculate or press Enter in the field.',
    'Daily calorie adjustment':
        'Enter an amount above or below the estimated maintenance calories, or use zero for maintenance.',
    'Age (years, 18+)': 'Enter an adult’s age in whole years.',
    Activity: 'Choose the activity level to use when estimating maintenance calories.',
    'Formula coefficient': 'Choose the sex coefficient used by the Mifflin–St Jeor equation.',
    'Price per litre or US gallon':
        'Use the price per US gallon for mpg and the price per litre for metric fuel economy.',
};
const clockSettings = {
    countdown: [
        {
            name: 'Target (local time)',
            about: 'Choose the target date and time in your browser’s time zone.',
        },
    ],
    pomodoro: [
        {
            name: 'Focus · Short · Long',
            about: 'The bar at the top: pick which phase the timer starts with, when it is stopped.',
        },
        { name: 'Sound', about: 'Ring when a phase ends.' },
        {
            name: 'Auto-start breaks',
            about: 'When a focus round ends, start its break straight away.',
        },
        {
            name: 'Focus (min)',
            about: 'Under Lengths on the right: set how long a focus session runs.',
        },
        { name: 'Short break (min)', about: 'Set the usual break after a focus session.' },
        { name: 'Long break (min)', about: 'Set the longer break after several focus sessions.' },
        {
            name: 'Rounds before long break',
            about: 'Set how many focus sessions run between long breaks.',
        },
    ],
};

export const tools: Partial<Record<ToolId, Guide>> = {};
export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    EVERYDAY_SPECS.map(([, slug, , intro]) => {
        const clock = isLiveClock(slug);
        const barcode = isBarcode(slug);
        const random = isRandomUtility(slug);
        const settings =
            slug === 'countdown' || slug === 'pomodoro'
                ? clockSettings[slug]
                : utilityFields(slug)
                      .filter(
                          (field) =>
                              slug !== 'scientific' || !['answer', 'memory'].includes(field.key),
                      )
                      .map((field) => ({
                          name: field.label,
                          about:
                              fieldsHelp[field.label] ??
                              (field.kind === 'choice'
                                  ? 'Choose ' + field.choices.join(', ') + '.'
                                  : field.kind === 'number'
                                    ? 'Enter a value from ' + field.min + ' to ' + field.max + '.'
                                    : 'Enter the ' + field.label.toLowerCase() + '.'),
                      }));
        const guide: Guide = {
            intro,
            steps: [
                {
                    title: 'Set your inputs',
                    target: 'utility-settings',
                    body: clock
                        ? 'Choose a target date or set the lengths of your work and break intervals.'
                        : 'Enter your values and choose the units or settings you need under Inputs on the left.',
                },
                {
                    title: clock ? 'Start the timer' : 'Read the result',
                    target: 'utility-result',
                    body:
                        slug === 'countdown'
                            ? 'Select Set target to see the time remaining or elapsed since that date.'
                            : slug === 'pomodoro'
                              ? 'Select Start or Resume under the timer. Pause, Skip, or Reset changes the current interval. Today on the right counts your focus rounds and time; the status bar shows what comes next.'
                              : random
                                ? 'Select Generate to draw values with your current settings. Select it again after changing the settings or to redraw.'
                                : slug === 'scientific'
                                  ? 'Select Calculate or press Enter after editing the expression. Store puts the result in memory, Recall inserts mem, and selecting a history item reloads it.'
                                  : barcode
                                    ? 'Check the preview and use Download to save the barcode as SVG or PNG.'
                                    : 'The answer, large at the top right, updates as you edit; its breakdown and any schedule are underneath, and the status bar says when it is up to date. Copy a value or download the summary. A CSV download is available when the result has a table.',
                },
            ],
            settings,
            tips: tips[slug]
                ? [tips[slug]]
                : clock
                  ? ['The clock uses your device’s time. Keep the page open for the alarm.']
                  : [],
        };
        return [everydayId(slug), guide];
    }),
);
