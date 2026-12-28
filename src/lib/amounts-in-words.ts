import { fieldOf } from '@/lib/settings-from-words';

export type AmountKind = 'plain' | '%' | 'years' | 'months';
export type Slot = {
    key: string;
    is: AmountKind;
    words?: string;
    unit?: string;
    optional?: boolean;
};
type Amount = { value: number; at: number; end: number; is: AmountKind; words: string };

export const NUMBER = '-?(?:\\d{1,3}(?:,\\d{3})+(?!\\d)|\\d+)(?:\\.\\d+)?';
const SCALES: Record<string, number> = {
    k: 1e3,
    thousand: 1e3,
    lakh: 1e5,
    lac: 1e5,
    m: 1e6,
    mn: 1e6,
    million: 1e6,
    crore: 1e7,
    b: 1e9,
    bn: 1e9,
    billion: 1e9,
};
const COINS =
    '(?:US)?\\$|[€£¥৳₹]|(?:usd|eur|gbp|bdt|inr|dollars?|euros?|pounds|taka|rupees?|rs\\.?|tk\\.?)(?![\\p{L}])';
const AMOUNT = new RegExp(
    `(?<![\\p{L}\\d.,^_])(?:(?:${COINS})\\s*)?(${NUMBER})(?:\\s*(${Object.keys(SCALES).join('|')})(?![\\p{L}\\d]))?(?:\\s*(?:${COINS}))?(\\s*(?:%|per\\s?cent(?!ile)|pct))?`,
    'giu',
);
const COUNTS = 'two three four five six seven eight nine ten eleven twelve'.split(' ');
const JOIN =
    '\\s*(?:of|is|was|are|at|to|=|:|about|around|for|from|with|only)?\\s*(?:an?\\s+|the\\s+)?';

export const withDigits = (ask: string) =>
    ask
        .replace(new RegExp(`(?<![\\p{L}-])(?:${COUNTS.join('|')})(?![\\p{L}-])`, 'giu'), (word) =>
            String(COUNTS.indexOf(word.toLowerCase()) + 2),
        )
        .replace(/−/g, '-')
        .replace(/(\d)\s*(?:px\s*)?[x×]\s*(?=\d)/gi, '$1 × ');

export const plainNumber = (text: string) => Number(text.replaceAll(',', ''));

function kindOf(percent: string | undefined, tail: string): AmountKind {
    if (percent) return '%';
    const time = tail.match(
        /^[\s-]*(years?|yrs?|months?|mos?)(?!\p{L})(?!\s+(?:old|salary))/iu,
    )?.[1];
    return !time ? 'plain' : /^y/i.test(time) ? 'years' : 'months';
}

function amountsIn(ask: string): Amount[] {
    return [...ask.matchAll(AMOUNT)].map((hit) => {
        const end = hit.index + hit[0].length;
        return {
            value: plainNumber(hit[1] ?? '') * (SCALES[hit[2]?.toLowerCase() ?? ''] ?? 1),
            at: hit.index,
            end,
            is: kindOf(hit[3], ask.slice(end)),
            words: hit[0].trim(),
        };
    });
}

const isTime = (is: AmountKind) => is === 'years' || is === 'months';
const isSame = (slot: Slot, amount: Amount) =>
    amount.is === slot.is || (isTime(amount.is) && isTime(slot.is));

const fits = (slot: Slot, amount: Amount, free: Set<Amount>) =>
    isSame(slot, amount) ||
    (amount.is === 'plain' && ![...free].some((other) => isSame(slot, other)));

const inUnit = (slot: Slot, amount: Amount) =>
    slot.is === amount.is || !isTime(amount.is) || !isTime(slot.is)
        ? amount.value
        : slot.is === 'months'
          ? amount.value * 12
          : amount.value / 12;

export type SaidValue = { value: string | number; words: string };

export function fillSlots(toolId: string, slots: Slot[], ask: string): Record<string, SaidValue> {
    const amounts = amountsIn(ask);
    const free = new Set(amounts);
    const read: Record<string, SaidValue> = {};
    const open = () => slots.filter((slot) => !read[slot.key]);
    const take = (slot: Slot, amount: Amount) => {
        free.delete(amount);
        const value = Number(inUnit(slot, amount).toPrecision(12));
        const isNumber = fieldOf(toolId, slot.key)?.k === 'number';
        read[slot.key] = { value: isNumber ? value : String(value), words: amount.words };
    };
    const names = (slot: Slot) => {
        const label = fieldOf(toolId, slot.key)?.l.replace(/\s*\(.*$/, '') ?? slot.key;
        return [slot.words, label.replace(/[.*+?^$()|[\]\\]/g, '\\$&')].filter(Boolean).join('|');
    };
    const between = (amount: Amount) => {
        const at = amounts.indexOf(amount);
        return {
            before: ask.slice(amounts[at - 1]?.end ?? 0, amount.at),
            after: ask.slice(amount.end, amounts[at + 1]?.at),
        };
    };
    const match = (test: (slot: Slot, amount: Amount) => boolean) => {
        for (const slot of open()) {
            const amount = [...free].find((each) => fits(slot, each, free) && test(slot, each));
            if (amount) take(slot, amount);
        }
    };
    match((slot, amount) =>
        slot.unit
            ? new RegExp(`^[\\s-]*(?:${slot.unit})(?!\\p{L})`, 'iu').test(between(amount).after)
            : false,
    );
    match((slot, amount) =>
        new RegExp(`(?<!\\p{L})(?:${names(slot)})${JOIN}$`, 'iu').test(between(amount).before),
    );
    match((slot, amount) =>
        new RegExp(`^[\\s-]*(?:(?:of|in|on)\\s+)?(?:${names(slot)})(?!\\p{L})`, 'iu').test(
            between(amount).after,
        ),
    );
    match((slot, amount) => !slot.optional && slot.is !== 'plain' && isSame(slot, amount));
    const left = open().filter((slot) => !slot.optional && slot.is === 'plain');
    const plain = [...free].filter((amount) => amount.is === 'plain');
    if (plain.length <= left.length)
        for (const slot of left) {
            const amount = plain.shift();
            if (amount) take(slot, amount);
        }
    return read;
}
