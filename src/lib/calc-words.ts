import {
    fillSlots,
    NUMBER,
    plainNumber,
    withDigits,
    type SaidValue,
    type Slot,
} from '@/lib/amounts-in-words';
import { evaluate } from '@/lib/calculator';
import { datesIn, localDay } from '@/lib/dates-in-words';
import { fieldOf, labelOf, type WordSetting, type WordValue } from '@/lib/settings-from-words';

type Said = Record<string, SaidValue | WordValue | undefined>;
type Pick = (ask: string, id: string) => Said;

const plain = (key: string, words?: string): Slot => ({ key, is: 'plain', words });
const percent = (key: string, words?: string): Slot => ({ key, is: '%', words });
const years: Slot = { key: 'years', is: 'years', words: 'after|over|for|in' };
const months: Slot = { key: 'months', is: 'months', words: 'term|over|for|tenure' };
const counted = (key: string, unit: string, words?: string): Slot => ({
    ...plain(key, words),
    unit,
});
const maybe = (slot: Slot): Slot => ({ ...slot, optional: true });

const EACH_MONTH = '(?:a|per|each|every|/)\\s*month|monthly';
const START = 'principal|invest\\w*|start\\w*|begin\\w*|have|deposit(?:ed)?|saved';
const RATE = 'rate|interest|apr|apy|return|growth|annual(?:ly)?|a year|per year|yearly';
const rate = percent('rate', RATE);
const people = maybe(
    counted('people', 'people|persons?|friends?|ways|guests?|of us', 'people|between|among|split'),
);
const tip = percent('tip', 'tip|gratuity');
const bill = plain('price', 'bill|dinner|lunch|meal|check|total|tip on');
const loan = [
    plain('principal', 'loan|borrow\\w*|principal|amount'),
    rate,
    months,
    maybe(plain('extra', 'extra')),
];
const from = 'from|was|original|old|start\\w*';
const to = 'to|now|new|end\\w*|worth|became|final|grew to';

const SLOTS: Record<string, Slot[]> = {
    '8px-grid-calculator': [
        plain('value', 'size|snap|round'),
        maybe(plain('base', 'grid|increment|px grid')),
        maybe(plain('steps', 'steps')),
    ],
    'golden-ratio-calculator': [plain('base'), maybe(plain('steps', 'steps'))],
    'percentage-change': [plain('a', from), plain('b', to)],
    'ratio-calculator': [plain('a'), plain('b'), maybe(plain('c', '='))],
    'proportion-calculator': [plain('a'), plain('b'), plain('c')],
    'compound-interest': [
        maybe(plain('deposit', `contribut\\w*|${EACH_MONTH}`)),
        plain('principal', START),
        rate,
        years,
    ],
    'simple-interest': [plain('principal', START), rate, years],
    'cagr-calculator': [plain('principal', from), plain('end', to), years],
    'roi-calculator': [
        plain('principal', `cost|spent|${START}`),
        plain('end', `return\\w*|sold(?: for)?|got back|${to}`),
        years,
    ],
    'loan-calculator': loan,
    'emi-calculator': loan,
    'discount-calculator': [
        maybe(percent('tax', 'tax|vat')),
        percent('discount', 'discount|off'),
        maybe(percent('second', 'then|another|extra|additional|and')),
        plain('price', 'price|on|costs?|for'),
    ],
    'tip-calculator': [maybe(tip), people, bill],
    'split-bill-calculator': [maybe(tip), people, bill],
    'sip-calculator': [
        maybe(percent('raise', 'raise|step[ -]?up')),
        plain('deposit', `invest\\w*|sip|${EACH_MONTH}`),
        rate,
        years,
    ],
    'inflation-calculator': [plain('price'), percent('rate', `inflation|${RATE}`), years],
    'savings-goal-calculator': [
        maybe(plain('deposit', `sav(?:e|ing)|${EACH_MONTH}`)),
        plain('target', 'goal|target|save|reach|need'),
        maybe(plain('principal', 'start\\w*(?: with)?|have|already|saved')),
        rate,
        years,
    ],
    'rule-of-72': [percent('rate', RATE)],
    'prime-number-checker': [plain('value')],
    'factorial-calculator': [plain('value')],
    'gcd-and-lcm-calculator': [plain('a'), plain('b')],
    'resolution-calculator': [
        counted('diagonal', 'inch(?:es)?|in|"|″', 'diagonal|screen'),
        plain('width'),
        plain('height'),
    ],
    'profit-margin-calculator': [
        plain('cost', 'cost\\w*|buy(?:ing)?|bought|paid'),
        plain('price', 'sell\\w*|sold|price|revenue'),
    ],
    'markup-calculator': [percent('markup', 'markup'), plain('cost', 'cost\\w*|on|price')],
    'break-even-calculator': [
        plain('cost', 'variable(?: costs?)?|unit cost|cost per unit|to make'),
        plain('fixed', 'fixed(?: costs?)?|rent|overheads?'),
        plain('price', 'sell\\w*|price|sold'),
    ],
    'revenue-calculator': [
        plain('units', 'units?|sales|sell\\w*|sold|customers|orders'),
        plain('price', 'price|at|each|per unit|apiece'),
        maybe(percent('growth', 'grow\\w*|month\\w*')),
        { ...months, optional: true },
    ],
    'commission-calculator': [
        maybe(plain('base', 'base(?: pay| salary)?|salary|plus')),
        percent('rate', 'commission'),
        plain('sales', 'sales|sold|on'),
    ],
    'roas-calculator': [
        plain('spend', 'spen[dt]\\w*|cost|ads?|ad spend'),
        plain('revenue', 'revenue|made|earned|returned|sales|back'),
        maybe(percent('margin', 'margin')),
    ],
    'freelance-rate-calculator': [
        percent('rate', 'tax(?:es)?'),
        maybe(plain('cost', 'expenses|costs?')),
        maybe(counted('weeks', 'weeks')),
        maybe(counted('hours', 'hours')),
        plain('income', 'earn|make|income|goal|want|take[- ]home'),
    ],
    'sales-tax-calculator': [percent('rate', 'tax|vat|gst'), plain('price', 'price|on|to|of')],
    'runway-calculator': [
        plain('expenses', 'expenses|spend\\w*|burn\\w*|costs?'),
        maybe(plain('revenue', 'revenue|income|earn\\w*|make|making')),
        maybe(percent('growth', 'grow\\w*')),
        plain('cash', 'cash|bank|have|raised|savings'),
    ],
    'unit-economics-calculator': [
        percent('churn', 'churn'),
        percent('margin', 'margin'),
        plain('cac', 'cac|acqui\\w*|to win|cost\\w*'),
        plain('arpa', `arpa|arpu|revenue|pays?|${EACH_MONTH}`),
    ],
    'percentile-calculator': [],
};

const amount = (text: string | undefined) => (text === undefined ? undefined : plainNumber(text));
const said = (value: WordValue | undefined, words: string | undefined): SaidValue | undefined =>
    value === undefined || typeof value === 'boolean' || !words
        ? undefined
        : { value, words: words.trim() };
const has = (ask: string, words: string) =>
    new RegExp(`(?<!\\p{L})(?:${words})(?!\\p{L})`, 'iu').test(ask);
const sized = (value: number, scale: number) => Number((value * scale).toFixed(1));
const N = `(${NUMBER})`;
const PAIR = new RegExp(`(?<![\\d.])${N}\\s*(?:×|by|:)\\s*${N}`, 'i');
const LIST = new RegExp(
    '(?<![\\p{L}\\d.])-?\\d[\\d.,]*(?:(?:\\s*(?:,\\s*and|,|;|and|&)\\s*|\\s+)-?\\d[\\d.,]*)+',
    'giu',
);

const listIn = (ask: string) =>
    ask
        .match(LIST)
        ?.reduce((longest, one) => (one.length > longest.length ? one : longest), '')
        .replace(/\s*(?:,?\s*and|&)\s*/gi, ', ')
        .replace(/[.,;\s]+$/, '');

const list =
    (key: string): Pick =>
    (ask) => ({ [key]: listIn(ask) });

const percentile: Pick = (ask) => {
    const hit = ask.match(
        /(?<![\d.])(\d+(?:\.\d+)?)\s*(?:st|nd|rd|th)?\s*percentile|percentile\s*(?:of|=|:)?\s*(\d+(?:\.\d+)?)(?!\s*[,;\d])/i,
    );
    return {
        percentile: said(amount(hit?.[1] ?? hit?.[2]), hit?.[0]),
        numbers: listIn(ask.replace(hit?.[0] ?? '', ' ; ')),
    };
};

const weighted: Pick = (ask) => {
    const pairs = [
        ...ask.matchAll(
            new RegExp(
                `(?<![\\d.])${N}\\s*%?\\s*(?:×|\\*|:|@|\\(|(?:with\\s+)?(?:an?\\s+)?weight\\w*(?:\\s+of)?)\\s*${N}`,
                'gi',
            ),
        ),
    ];
    const lines = ask
        .split('\n')
        .filter((line) => /^\s*-?[\d.]+\s*[,;\s]\s*-?[\d.]+\s*$/.test(line));
    return {
        pairs:
            pairs.map((pair) => `${pair[1]}, ${pair[2]}`).join('\n') ||
            lines.map((line) => line.trim()).join('\n') ||
            undefined,
    };
};

const UNIT = 'px|pt|cm|mm|in|rem|em|vw|vh|vmin|vmax|%';
const cssLength: Pick = (ask, id) => {
    const screen = ask.match(PAIR);
    const units = fieldOf(id, 'unit')?.c ?? [];
    const hit = [
        ...ask
            .replace(screen?.[0] ?? '', ' ')
            .matchAll(new RegExp(`${N}\\s*(${UNIT})(?!\\w)`, 'gi')),
    ].find((each) => units.includes(each[2]?.toLowerCase() ?? ''));
    const root = ask.match(
        /(?:root|base)(?:\s+font)?(?:\s+size)?\s*(?:of|is|=|:)?\s*(\d+(?:\.\d+)?)/i,
    );
    return {
        value: said(amount(hit?.[1]), hit?.[0]),
        unit: hit?.[2]?.toLowerCase(),
        rootFontSize: said(amount(root?.[1]), root?.[0]),
        viewportWidth: said(amount(screen?.[1]), screen?.[0]),
        viewportHeight: said(amount(screen?.[2]), screen?.[0]),
    };
};

const aspectRatio: Pick = (ask) => {
    const pair = ask.match(PAIR);
    if (!pair) return {};
    const rest = ask.replace(pair[0], ' ');
    const hit = rest.match(new RegExp(`(?<![\\w.])${N}`));
    return {
        width: said(amount(pair[1]), pair[0]),
        height: said(amount(pair[2]), pair[0]),
        axis: hit && has(rest, 'height|high|tall') ? 'height' : 'width',
        target: said(amount(hit?.[0]), hit?.[0]),
    };
};

const printSize: Pick = (ask) => {
    const dpi = ask.match(/(\d+(?:\.\d+)?)\s*(?:dpi|ppi)/i);
    const pairs = [
        ...ask.matchAll(new RegExp(`${PAIR.source}\\s*(inch(?:es)?|in|"|″|cm)?(?!\\p{L})`, 'giu')),
    ];
    const isPaper = (pair: RegExpMatchArray) =>
        Boolean(pair[3]) || (Number(pair[1]) < 60 && Number(pair[2]) < 60);
    const paper = pairs.find(isPaper);
    const pixels = pairs.find((pair) => !isPaper(pair));
    return {
        mode: paper ? (pixels ? 'DPI' : 'Pixels') : 'Print size',
        unit: has(ask, 'cm') ? 'cm' : 'inches',
        width: said(amount(pixels?.[1]), pixels?.[0]),
        height: said(amount(pixels?.[2]), pixels?.[0]),
        printWidth: said(amount(paper?.[1]), paper?.[0]),
        printHeight: said(amount(paper?.[2]), paper?.[0]),
        dpi: said(amount(dpi?.[1]), dpi?.[0]),
    };
};

const spoken = (ask: string) =>
    ask
        .replace(/\bsquared\b/gi, '^2')
        .replace(/\bcubed\b/gi, '^3')
        .replace(/\bplus\b/gi, '+')
        .replace(/\bminus\b/gi, '-')
        .replace(/\b(?:times|multiplied by)\b/gi, '*')
        .replace(/\b(?:divided by|over)\b/gi, '/');

const expression: Pick = (ask) => {
    const text = spoken(ask).replace(/[?=.\s]+$/, '');
    const starts = [0, ...[...text.matchAll(/(?<=[\s:])\S/g)].map((hit) => hit.index)];
    const found = starts
        .map((at) => text.slice(at))
        .find((part) => {
            const done =
                /\d/.test(part) &&
                !/\d\.\d+\.\d/.test(part) &&
                evaluate(part, { degrees: true, ans: 0, mem: 0 });
            return done && done.error === undefined;
        });
    return {
        expression: found,
        notation:
            ['Fixed', 'Scientific', 'Engineering'].find((name) =>
                has(ask, `${name} (?:notation|format)`),
            ) ?? 'Normal',
    };
};

const percentage: Pick = (ask) => {
    const whole = ask.match(
        new RegExp(`${N}\\s+is\\s+${N}\\s*(?:%|per\\s?cent)\\s+of\\s+(?:what|which)`, 'i'),
    );
    const apart = ask.match(
        new RegExp(`difference\\s+(?:between|of)\\s+${N}\\s+(?:and|to)\\s+${N}`, 'i'),
    );
    const moved = ask.match(
        new RegExp(`(?:increase|decrease|change)\\w*\\s+(?:from\\s+)?${N}\\s+to\\s+${N}`, 'i'),
    );
    const hit = whole ?? apart ?? moved;
    if (!hit) return {};
    return {
        mode: whole ? 'Find the whole' : apart ? 'Percent difference' : 'Percent change',
        a: said(amount(hit[1]), hit[0]),
        b: said(amount(hit[2]), hit[0]),
    };
};

const CLOCK = '\\d{1,3}:\\d{2}(?::\\d{2})?(?!\\d)';
const PARTS = ['days?|d', 'hours?|hrs?|h', 'minutes?|mins?|m', 'seconds?|secs?|s'];
const SPOKEN = `(?=\\d)${PARTS.map((unit) => `(?:\\d+(?:\\.\\d+)?\\s*(?:${unit})(?!\\p{L})(?:\\s*(?:and\\s+)?(?=\\d))?)?`).join('')}(?<=\\p{L})`;
const LENGTH = new RegExp(`(?<![\\p{L}\\d:.])(?:P[\\dDT][\\dDTHMS.]*|${CLOCK}|${SPOKEN})`, 'giu');
const lengthsIn = (ask: string) =>
    (ask.match(LENGTH) ?? []).map((text) => text.replace(/\s*and\s*/gi, ' ').trim());

const timeSum: Pick = (ask) => {
    const [one, two] = lengthsIn(ask);
    const taken = has(ask, 'subtract|minus|less|take|deduct') || /\d\s*-\s*\d/.test(ask);
    const back = has(ask, 'from') && taken;
    return {
        first: back ? two : one,
        second: back ? one : two,
        mode: taken ? 'Subtract' : 'Add',
    };
};

const TOWARD = 'until|till|til|to|before|left';
const span =
    (start: string, end: string): Pick =>
    (ask) => {
        const now = new Date();
        const [one, two] = datesIn(ask);
        if (!one) return {};
        const today = localDay(now);
        if (two) return { [start]: said(one.value, one.words), [end]: said(two.value, two.words) };
        const next =
            one.yearless && one.value < today
                ? `${now.getFullYear() + 1}${one.value.slice(4)}`
                : one.value;
        return has(ask.slice(0, one.at), TOWARD)
            ? { [start]: said(today, 'today'), [end]: said(next, one.words) }
            : { [start]: said(one.value, one.words), [end]: said(today, 'today') };
    };

const shiftedDate: Pick = (ask) => {
    const [start] = datesIn(ask);
    const hit = ask.match(
        /(\d+)\s*(business|working|week)?[\s-]*(days?|weeks?|months?|years?)(?!\p{L})/iu,
    );
    const back = has(ask, 'before|ago|minus|subtract|earlier|prior|back');
    return {
        start: hit ? said(start?.value ?? localDay(), start?.words ?? 'today') : undefined,
        amount: said(hit ? Number(hit[1]) * (back ? -1 : 1) : undefined, hit?.[0]),
        unit: !hit
            ? undefined
            : hit[2]
              ? 'business days'
              : `${hit[3]?.toLowerCase().replace(/s$/, '')}s`,
    };
};

const birthday: Pick = (ask) => {
    const [birth, asOf] = datesIn(ask).filter((date) => !/^(?:today|now)$/i.test(date.words));
    if (!birth || birth.yearless) return {};
    return {
        birth: said(birth.value.slice(0, 10), birth.words),
        asOf: said(asOf?.value.slice(0, 10), asOf?.words),
    };
};

const oneDate: Pick = (ask) => {
    const [date, reference] = datesIn(ask);
    return {
        date: said(date?.value, date?.words),
        reference: said(reference?.value, reference?.words),
    };
};

const CITIES: Record<string, string> = {
    utc: 'UTC',
    gmt: 'UTC',
    est: 'America/New_York',
    edt: 'America/New_York',
    et: 'America/New_York',
    nyc: 'America/New_York',
    cst: 'America/Chicago',
    cdt: 'America/Chicago',
    mst: 'America/Denver',
    pst: 'America/Los_Angeles',
    pdt: 'America/Los_Angeles',
    'san francisco': 'America/Los_Angeles',
    cet: 'Europe/Berlin',
    cest: 'Europe/Berlin',
    jst: 'Asia/Tokyo',
    japan: 'Asia/Tokyo',
    ist: 'Asia/Kolkata',
    india: 'Asia/Kolkata',
    delhi: 'Asia/Kolkata',
    mumbai: 'Asia/Kolkata',
    kolkata: 'Asia/Kolkata',
    bangladesh: 'Asia/Dhaka',
    beijing: 'Asia/Shanghai',
    china: 'Asia/Shanghai',
    uk: 'Europe/London',
};

function zonesIn(ask: string) {
    const names = new Map(Object.entries(CITIES));
    for (const zone of Intl.supportedValuesOf('timeZone')) {
        names.set(zone.toLowerCase(), zone);
        const city = zone.split('/').pop()?.replaceAll('_', ' ').toLowerCase() ?? '';
        if (!names.has(city)) names.set(city, zone);
    }
    const lower = ask.toLowerCase();
    const found = [...names]
        .map(([name, zone]) => ({
            name,
            zone,
            at: lower.search(new RegExp(`(?<![\\w/])${name.replace(/[+]/g, '\\+')}(?![\\w/])`)),
        }))
        .filter((hit) => hit.at >= 0);
    return found
        .filter(
            (hit) =>
                !found.some(
                    (other) =>
                        other.name.length > hit.name.length &&
                        other.at <= hit.at &&
                        other.at + other.name.length >= hit.at + hit.name.length,
                ),
        )
        .sort((a, b) => a.at - b.at);
}

function hourIn(ask: string) {
    const hit = ask.match(
        /(?<![\d:-])(\d{1,2})(?::(\d{2}))?\s*([ap])\.?m\b\.?|(?<![\d:-])(\d{1,2}):(\d{2})(?!\d)|\b(noon|midnight)\b/i,
    );
    if (!hit) return undefined;
    const half = hit[3]?.toLowerCase();
    const named = hit[6] && (hit[6].toLowerCase() === 'noon' ? 12 : 0);
    const hour = Number(named || hit[1] || hit[4] || 0);
    const full = half ? (hour % 12) + (half === 'p' ? 12 : 0) : hour;
    const minute = Number(hit[2] ?? hit[5] ?? 0);
    return full < 24 && minute < 60
        ? `${String(full).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
        : undefined;
}

const zonedTime = (ask: string) => {
    const [day] = datesIn(ask);
    const hour = day?.value.slice(11) || hourIn(day ? ask.replace(day.words, ' ') : ask);
    const date = day?.value.slice(0, 10) ?? localDay();
    return { hour, day: day?.value.slice(0, 10), time: hour ? `${date}T${hour}` : undefined };
};

const zones: Pick = (ask) => {
    const [from, to] = zonesIn(ask);
    return { time: zonedTime(ask).time, from: from?.zone, to: to?.zone };
};

const isoDate: Pick = (ask) => {
    const { time, day } = zonedTime(ask);
    return { date: time ?? day, zone: zonesIn(ask)[0]?.zone };
};

const POWERS: Record<string, number> = { square: 2, cube: 3, squared: 2, cubed: 3 };
const exponent: Pick = (ask) => {
    const root = ask.match(
        new RegExp(`(square|cube|(\\d+)(?:st|nd|rd|th))\\s+root\\s+(?:of\\s+)?${N}`, 'i'),
    );
    if (root)
        return {
            mode: 'Root',
            a: said(amount(root[3]), root[0]),
            b: said(POWERS[root[1]?.toLowerCase() ?? ''] ?? Number(root[2]), root[0]),
        };
    const word = ask.match(new RegExp(`${N}\\s*(squared|cubed)`, 'i'));
    const power = ask.match(
        new RegExp(
            `${N}\\s*(?:\\^|\\*\\*|(?:raised\\s+)?to\\s+(?:the\\s+)?(?:power\\s+)?(?:of\\s+)?|power\\s+(?:of\\s+)?)\\s*${N}`,
            'i',
        ),
    );
    const hit = word ?? power;
    return hit
        ? {
              mode: 'Power',
              a: said(amount(hit[1]), hit[0]),
              b: said(word ? POWERS[word[2]?.toLowerCase() ?? ''] : amount(hit[2]), hit[0]),
          }
        : {};
};

const logarithm: Pick = (ask) => {
    const natural = ask.match(
        new RegExp(`(?:\\bln|natural\\s+log\\w*)\\s*(?:of\\s*)?\\(?${N}`, 'i'),
    );
    if (natural) return { a: said(amount(natural[1]), natural[0]), b: Math.E };
    const base = ask.match(new RegExp(`base\\s*${N}|\\blog_?${N}\\s*(?:\\(|of\\s)`, 'i'));
    const rest = base ? ask.replace(/base\s*[\d.,]+|(?<=\blog)_?\d+/i, ' ') : ask;
    const value = rest.match(new RegExp(`(?<![\\w.])${N}`));
    return {
        a: said(amount(value?.[0]), value?.[0]),
        b: said(amount(base?.[1] ?? base?.[2]), base?.[0]),
    };
};

const modulo: Pick = (ask) => {
    const hit = ask.match(
        new RegExp(
            `${N}\\s*(?:mod(?:ulo|ulus)?|%|(?:is\\s+)?divided\\s+by|÷|/|by|and)\\s*${N}`,
            'i',
        ),
    );
    return { a: hit?.[1]?.replaceAll(',', ''), b: hit?.[2]?.replaceAll(',', '') };
};

const quadratic: Pick = (ask) => {
    const named = Object.fromEntries(
        [...ask.matchAll(new RegExp(`(?<!\\p{L})([abc])\\s*(?:=|:|is)\\s*${N}`, 'giu'))].map(
            (hit) => [hit[1]?.toLowerCase() ?? '', said(amount(hit[2]), hit[0])],
        ),
    );
    if (Object.keys(named).length) return named;
    const text = ask.replace(/\s|\*/g, '').replace(/²/g, '^2');
    const hit = text.match(/([+-]?[\d.]*)x\^2(?:([+-][\d.]*)x(?!\^))?([+-][\d.]+)?=(-?[\d.]+)/i);
    if (!hit)
        return fillSlots('quadratic-equation-solver', [plain('a'), plain('b'), plain('c')], ask);
    const times = (part: string | undefined) =>
        part === undefined ? 0 : /\d/.test(part) ? Number(part) : part === '-' ? -1 : 1;
    return {
        a: said(times(hit[1]), hit[0]),
        b: said(times(hit[2]), hit[0]),
        c: said(Number(hit[3] ?? 0) - Number(hit[4]), hit[0]),
    };
};

const PART = '-?(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:\\.\\d+)?)';
const fractions: Pick = (ask) => {
    const hit = ask.match(
        new RegExp(
            `(?<![\\w.])(${PART})\\s*(plus|and|to|minus|from|times|multiplied by|divided by|by|with|[+×x*÷/-])\\s*(${PART})(?![\\w/])`,
            'i',
        ),
    );
    if (!hit) return {};
    const mode =
        has(ask, 'subtract|minus|take') || hit[2] === '-'
            ? 'Subtract'
            : has(ask, 'times|multipl\\w*') || /^[×x*]$/.test(hit[2] ?? '')
              ? 'Multiply'
              : has(ask, 'divide\\w*') || /^[÷/]$/.test(hit[2] ?? '')
                ? 'Divide'
                : 'Add';
    const back = hit[2]?.toLowerCase() === 'from';
    return { a: hit[back ? 3 : 1], b: hit[back ? 1 : 3], mode };
};

const roman: Pick = (ask) => ({
    number:
        ask.match(/(?<!\w)(?=[MDCLXV])[MDCLXVI]+(?!\w)/)?.[0] ??
        ask.match(new RegExp(`(?<![\\w.])${NUMBER}`))?.[0].replaceAll(',', '') ??
        ask.match(/(?<!\w)[MDCLXVI]{2,}(?!\w)/)?.[0],
});

const COIN_NAMES: [string, RegExp][] = [
    ['USD', /\$|\busd\b|\bdollars?\b/i],
    ['EUR', /€|\beur\b|\beuros?\b/i],
    ['GBP', /£|\bgbp\b|\bpounds?\b/i],
    ['BDT', /৳|\bbdt\b|\btaka\b|\btk\b/i],
    ['INR', /₹|\binr\b|\brupees?\b/i],
];
const inWords: Pick = (ask, id) => ({
    number: ask.match(new RegExp(`(?<![\\w.])${NUMBER}`))?.[0].replaceAll(',', ''),
    ...(id === 'amount-in-words'
        ? { currency: COIN_NAMES.find(([, name]) => name.test(ask))?.[0] }
        : {}),
});

function heightIn(ask: string) {
    const feet = ask.match(
        /(\d)\s*(?:ft|feet|foot|['’′])(?:\s*(?:and\s+)?(\d{1,2}(?:\.\d+)?)\s*(?:in(?:ch(?:es)?)?(?!\p{L})|"|″|”)?)?/iu,
    );
    if (feet) return { inches: Number(feet[1]) * 12 + Number(feet[2] ?? 0), words: feet[0] };
    const metres = ask.match(/(?<![\d.])([12])\s*m\s*(\d{2})(?!\d)/i);
    if (metres) return { inches: Number(`${metres[1]}${metres[2]}`) / 2.54, words: metres[0] };
    const hit = ask.match(
        /(\d+(?:\.\d+)?)\s*(cms?|centimet\w+|m|met(?:er|re)s?|in(?:ch(?:es)?)?|"|″)(?!\p{L})/iu,
    );
    if (!hit) return undefined;
    const size = Number(hit[1]);
    const inches = /^(?:in|"|″)/i.test(hit[2] ?? '')
        ? size
        : (/^c/i.test(hit[2] ?? '') ? size : size * 100) / 2.54;
    return { inches, words: hit[0] };
}

function weightIn(ask: string) {
    const hit = ask.match(/(\d+(?:\.\d+)?)\s*(kgs?|kilo\w*|lbs?|pounds?|st|stones?)(?!\p{L})/iu);
    if (!hit) return undefined;
    const size = Number(hit[1]);
    const unit = hit[2]?.toLowerCase() ?? '';
    const pounds = unit.startsWith('k')
        ? size / 0.45359237
        : unit.startsWith('s')
          ? size * 14
          : size;
    return { pounds, metric: unit.startsWith('k'), words: hit[0] };
}

const body: Pick = (ask, id) => {
    const height = heightIn(ask);
    const weight = weightIn(ask);
    const us = weight
        ? !weight.metric
        : Boolean(height && /ft|feet|foot|in|['’′"″]/i.test(height.words));
    const age = ask.match(
        /(\d{1,3})\s*(?:years?|yrs?|yo|y\/o)(?!\p{L})|(?<!\p{L})aged?\s*(?:of|is|=|:)?\s*(\d{1,3})/iu,
    );
    const rest = [height, weight].reduce((text, one) => text.replace(one?.words ?? '', ' ; '), ask);
    const slots = [plain('height', 'tall|high'), plain('weight', 'weigh\\w*')];
    const named = fillSlots(id, slots, age ? rest.replace(age[0], ' ; ') : rest);
    return {
        ...named,
        units: height || weight ? (us ? 'US (in, lb)' : 'Metric (cm, kg)') : undefined,
        ...(height ? { height: said(sized(height.inches, us ? 1 : 2.54), height.words) } : {}),
        ...(weight
            ? { weight: said(sized(weight.pounds, us ? 1 : 0.45359237), weight.words) }
            : {}),
        ...(id === 'tdee-calculator'
            ? {
                  age: said(amount(age?.[1] ?? age?.[2]), age?.[0]),
                  sex: has(ask, 'female|woman|girl|lady')
                      ? 'Female'
                      : has(ask, 'male|man|boy|guy')
                        ? 'Male'
                        : undefined,
              }
            : {}),
    };
};

const fuel: Pick = (ask, id) => {
    const economy = ask.match(
        /(\d+(?:\.\d+)?)\s*(l(?:it(?:er|re)s?)?\s*(?:\/|per)\s*100\s*km|km\s*(?:\/|per)\s*l(?:it(?:er|re))?(?!\p{L})|mpg|miles\s+per\s+gallon)(\s*\(?uk\)?)?/iu,
    );
    const unit = economy?.[2]?.toLowerCase() ?? '';
    const rest = ask.replace(economy?.[0] ?? '', ' ; ');
    const distance = rest.match(new RegExp(`${N}\\s*(km|kilomet\\w+|miles?|mi)(?!\\p{L})`, 'iu'));
    const left = rest.replace(distance?.[0] ?? '', ' ; ');
    return {
        distance: said(amount(distance?.[1]), distance?.[0]),
        units: !distance ? undefined : /^k/i.test(distance[2] ?? '') ? 'Kilometers' : 'Miles',
        economy: said(amount(economy?.[1]), economy?.[0]),
        economyUnit: economy
            ? /^l/.test(unit)
                ? 'L/100 km'
                : /^k/.test(unit)
                  ? 'km/L'
                  : economy[3]
                    ? 'mpg (UK)'
                    : 'mpg (US)'
            : undefined,
        ...fillSlots(
            id,
            [people, plain('price', 'price|fuel|gas|petrol|per (?:lit\\w+|gallon)')],
            left,
        ),
    };
};

const power: Pick = (ask, id) => {
    const text = ask
        .replace(
            new RegExp(`${N}\\s*(?:kw|kilowatts?)(?![\\p{L}])`, 'giu'),
            (_, size: string) => `${plainNumber(size) * 1000} watts`,
        )
        .replace(new RegExp(`${N}\\s*(?:cents?|¢|p)(?!\\p{L})`, 'giu'), (_, size: string) =>
            String(plainNumber(size) / 100),
        );
    return fillSlots(
        id,
        [
            counted('price', '(?:per|a|/|for each)\\s*(?:kwh|unit)', 'price|rate|tariff'),
            counted('watts', 'watts?|w', 'power'),
            counted('hours', 'hours?|hrs?|h', 'for'),
            maybe(counted('days', 'days?')),
            maybe(counted('count', 'devices?|bulbs?|lights?|fans?|heaters?')),
        ],
        text,
    );
};

const pace: Pick = (ask) => {
    const each = ask.match(
        new RegExp(
            `(${CLOCK}|${SPOKEN})\\s*(?:min\\w*\\s*)?(?:/|per|an?|each)\\s*(km|kilomet\\w+|miles?|mi)(?!\\p{L})`,
            'iu',
        ),
    );
    const rest = ask.replace(each?.[0] ?? '', ' ');
    const far = rest.match(
        /(\d+(?:\.\d+)?)\s*(kms?|k|kilomet\w+|miles?|mi)(?!\p{L})|(half[\s-]+)?marathon/iu,
    );
    const race = far && !far[1];
    const distance = race ? (far[3] ? 21.0975 : 42.195) : amount(far?.[1]);
    const [time] = lengthsIn(rest.replace(far?.[0] ?? '', ' '));
    const slow = distance !== undefined && distance > 15 && /^\d:\d\d$/.test(time ?? '');
    return {
        mode: each ? (far ? 'Elapsed time' : 'Distance') : 'Pace',
        units: /^mi/i.test(far?.[2] ?? each?.[2] ?? '') ? 'Miles' : 'Kilometers',
        distance: said(distance, far?.[0]),
        time: slow ? `${time}:00` : time,
        pace: each?.[1],
    };
};

const PERIODS: [string, string][] = [
    ['Every two weeks', '(?:every|per)\\s+(?:2|other)\\s+weeks?|bi-?weekly|fortnight\\w*'],
    ['Hourly', '(?:an?|per|/|each)\\s*(?:hour|hr)|hourly'],
    ['Daily', '(?:a|per|/|each)\\s*day|daily'],
    ['Weekly', '(?:a|per|/|each)\\s*week|weekly'],
    ['Monthly', EACH_MONTH],
    ['Annual', '(?:a|per|/|each)\\s*(?:year|annum)|annual(?:ly)?|yearly|salary'],
];
const salary: Pick = (ask, id) => {
    const hours = ask.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?)(?:\s*(?:a|per|\/|each)\s*week)?/i);
    const rest = ask.replace(hours?.[0] ?? '', ' ; ');
    const slots = [
        maybe(counted('days', 'days?')),
        maybe(counted('weeks', 'weeks')),
        plain('pay', 'pay|earn\\w*|make|making|salary'),
    ];
    const asked = rest.split(/(?<!\p{L})(?:to|into|as|in)(?!\p{L})/iu)[0] ?? rest;
    return {
        ...fillSlots(id, slots, rest),
        hours: said(amount(hours?.[1]), hours?.[0]),
        period: PERIODS.find(([, words]) => has(asked, words))?.[0],
    };
};

const outOf =
    (all: string, some: string, allWords: string, someWords: string): Pick =>
    (ask, id) => {
        const named = fillSlots(id, [plain(some, someWords), plain(all, allWords)], ask);
        const [big, small] = [named[all], named[some]];
        return big && small && Number(small.value) > Number(big.value)
            ? { [all]: small, [some]: big }
            : named;
    };

const adCost =
    (count: string, words: string): Pick =>
    (ask, id) => {
        const coin = ask.match(new RegExp(`[$€£₹৳]\\s*(${NUMBER}\\s*[km]?)(?![\\p{L}\\d])`, 'iu'));
        const slots = [
            plain(count, words),
            plain('spend', 'spen[dt]\\w*|cost\\w*|budget|paid|for'),
        ];
        const read = fillSlots(id, slots, ask);
        const money = coin && fillSlots(id, [plain('spend')], coin[0]).spend;
        const rest = coin ? fillSlots(id, [plain(count, words)], ask.replace(coin[0], ' ; ')) : {};
        return money ? { spend: money, ...rest } : read;
    };

const taxed: Pick = (ask, id) => ({
    ...fillSlots(id, SLOTS['sales-tax-calculator'] ?? [], ask),
    mode: has(ask, 'remove|before|without|exclud\\w*|includ\\w*|inclusive|reverse')
        ? 'Remove included tax'
        : undefined,
});

const mortgage: Pick = (ask, id) => {
    const share = ask.match(new RegExp(`${N}\\s*(?:%|per\\s?cent)\\s*(?:down|deposit)`, 'i'));
    const slots = [
        maybe(plain('down', 'down(?: payment)?|deposit')),
        maybe(plain('tax', 'tax(?:es)?')),
        maybe(plain('insurance', 'insurance')),
        plain('price', 'home|house|price|mortgage|property'),
        rate,
        { ...years, words: `term|${years.words}` },
    ];
    const read = fillSlots(id, slots, ask.replace(share?.[0] ?? '', ' ; '));
    const down =
        share && read.price ? (Number(read.price.value) * Number(share[1])) / 100 : undefined;
    return down === undefined ? read : { ...read, down: said(down, share?.[0]) };
};

const PACKS: [string, string][] = [
    ['Kilograms', 'kgs?|kilo\\w*'],
    ['Milliliters', 'ml|millilit\\w+'],
    ['US fluid ounces', 'fl\\.?\\s*oz|fluid ounces?'],
    ['Ounces (weight)', 'oz|ounces?'],
    ['Pounds', 'lbs?|pounds?'],
    ['Grams', 'g|gms?|grams?'],
    ['Liters', 'l|lit\\w+'],
    ['Pieces', 'pieces?|pcs?|items?|pack|units?|eggs?|rolls?'],
];
const packs: Pick = (ask) => {
    const unit = `(${PACKS.map(([, words]) => words).join('|')})(?!\\p{L})`;
    const found = [
        ...ask.matchAll(
            new RegExp(
                `[$€£₹৳]?\\s*${N}\\s*(?:for|per|/)\\s*(?:an?\\s+)?${N}\\s*${unit}|${N}\\s*${unit}\\s*(?:for|at|is|costs?|@)\\s*[$€£₹৳]?\\s*${N}`,
                'giu',
            ),
        ),
    ];
    return Object.fromEntries(
        found.slice(0, 2).flatMap((hit, index) => {
            const side = index ? 'b' : 'a';
            const name = (hit[3] ?? hit[5] ?? '').toLowerCase();
            const pack = PACKS.find(([, words]) => new RegExp(`^(?:${words})$`, 'iu').test(name));
            return [
                [side, said(amount(hit[1] ?? hit[6]), hit[0])],
                [`q${side}`, said(amount(hit[2] ?? hit[4]), hit[0])],
                [`u${side}`, pack?.[0]],
            ];
        }),
    );
};

const vesting: Pick = (ask, id) => {
    const [start, asOf] = datesIn(ask);
    const rest = [start, asOf].reduce((text, date) => text.replace(date?.words ?? '', ' ; '), ask);
    const slots: Slot[] = [
        {
            key: 'cliff',
            is: 'months',
            unit: '(?:months?|years?)\\s+cliff',
            words: 'cliff',
            optional: true,
        },
        { ...years, optional: true, words: `vest\\w*|${years.words}` },
        counted('shares', 'shares?|options?|rsus?|stock'),
    ];
    return {
        ...fillSlots(id, slots, rest),
        every: has(ask, 'quarterly|(?:every|each|a|per) quarter')
            ? 'Quarter'
            : has(ask, 'yearly|annually|(?:every|each|a|per) year')
              ? 'Year'
              : 'Month',
        start: said(start?.value.slice(0, 10), start?.words),
        asOf: said(asOf?.value.slice(0, 10), asOf?.words),
    };
};

const funding: Pick = (ask) => {
    const money = '[$€£]?\\s*(\\d[\\d.,]*\\s*(?:k|m|mn|million|b|bn|billion)?)(?!\\p{L})';
    const stake = ask.match(new RegExp(`${N}\\s*(?:%|per\\s?cent)`, 'i'));
    const round = ask.match(
        new RegExp(
            `(?:rais\\w*|round\\s+of)\\s*${money}\\s*(?:at|on)\\s*(?:an?\\s+)?${money}`,
            'iu',
        ),
    );
    const short = (text = '') =>
        text.trim().replace(/\s*(k|m|b)\w*$/i, (_, unit: string) => unit.toUpperCase());
    return {
        stake: said(amount(stake?.[1]), stake?.[0]),
        rounds: round ? `Round 1: ${short(round[1])}, ${short(round[2])}` : undefined,
        valuation: /post[\s-]*money/i.test(ask) ? 'Post-money' : undefined,
    };
};

const PICKS: Record<string, Pick> = {
    ...Object.fromEntries(
        Object.entries(SLOTS).map(([key, slots]) => [
            key,
            (ask: string, id: string) => fillSlots(id, slots, ask),
        ]),
    ),
    'average-calculator': list('list'),
    'statistics-calculator': list('numbers'),
    'standard-deviation': list('numbers'),
    'percentile-calculator': percentile,
    'weighted-average': weighted,
    'px-to-rem': cssLength,
    'viewport-unit-calculator': cssLength,
    'aspect-ratio-calculator': aspectRatio,
    'dpi-and-print-size': printSize,
    'scientific-calculator': expression,
    'scientific-calculator-pro': expression,
    'percentage-calculator': percentage,
    'time-calculator': timeSum,
    'duration-calculator': (ask) => ({ durations: lengthsIn(ask).join('\n') || undefined }),
    'date-difference': span('start', 'end'),
    'working-days-calculator': span('start', 'end'),
    'add-subtract-days': shiftedDate,
    'age-calculator': birthday,
    'life-countdown': (ask) => ({ birth: birthday(ask, '').birth }),
    'week-number': (ask) => ({ date: oneDate(ask, '').date }),
    'relative-time': oneDate,
    'time-zone-converter': zones,
    'iso-8601-formatter': isoDate,
    'exponent-calculator': exponent,
    'logarithm-calculator': logarithm,
    'modulo-calculator': modulo,
    'quadratic-equation-solver': quadratic,
    'fraction-calculator': fractions,
    'roman-numeral-converter': roman,
    'number-to-words': inWords,
    'amount-in-words': inWords,
    'bmi-calculator': body,
    'tdee-calculator': body,
    'fuel-cost-calculator': fuel,
    'electricity-cost': power,
    'running-pace-calculator': pace,
    'salary-converter': salary,
    'conversion-rate-calculator': outOf(
        'visitors',
        'conversions',
        'visit\\w*|sessions?|users?|out of|from',
        'conver\\w*|sales|sign-?ups?|orders?|purchases?',
    ),
    'ctr-calculator': outOf('impressions', 'clicks', 'impressions?|views?|out of', 'clicks?'),
    'cpm-calculator': adCost('impressions', 'impressions?|views?'),
    'cpc-calculator': adCost('clicks', 'clicks?'),
    'sales-tax-calculator': taxed,
    'mortgage-calculator': mortgage,
    'unit-price-comparison': packs,
    'vesting-schedule': vesting,
    'funding-round-calculator': funding,
};

const DAYS =
    /\d\s*(?:business\s+|working\s+)?(?:days?|weeks?|months?|years?)\s+(?:before|after|from)\s/i;
const SUM =
    /^(?:(?:please\s+)?(?:calculate|compute|evaluate|solve|work out|what(?:['’]?s|\s+is))\s+)?(.*?)\s*[=?]*$/i;

export function calcAsked(message: string) {
    const ask = message.trim();
    if (ask.includes('\n') || ask.length > 200) return undefined;
    if (/\d\s*(?:%|per\s?cent)\s+of\s+(?:what|which)/i.test(ask)) return 'percentage-calculator';
    if (/\d\s*(?:%|per\s?cent)\s+off(?!\w)/i.test(ask) && (ask.match(/\d+/g)?.length ?? 0) > 1)
        return 'discount-calculator';
    if (/percent\w*\s+difference.*\d.*\d/i.test(ask)) return 'percentage-calculator';
    if (has(ask, 'loan') && /\d\s*%/.test(ask) && !has(ask, 'emi|mortgage|home'))
        return 'loan-calculator';
    if (has(ask, 'ppi') && has(ask, '\\d+(?:\\.\\d+)?[\\s-]*inch(?:es)?'))
        return 'resolution-calculator';
    const dates = datesIn(ask);
    if (dates.length === 2 && has(ask, 'between|how many|how long|(?:days|weeks|months) from'))
        return has(ask, 'business|working|work|weekdays?') ? undefined : 'date-difference';
    if (dates.length === 1 && has(ask, 'days|weeks|months') && has(ask, 'until|till|since'))
        return has(ask, 'business|working|work|weekdays?') ? undefined : 'date-difference';
    if (dates.length === 1 && DAYS.test(ask)) return 'add-subtract-days';
    if (has(ask, 'statistics|stats') && (listIn(ask)?.match(/\d+/g)?.length ?? 0) > 2)
        return 'statistics-calculator';
    const sum = ask.match(SUM)?.[1] ?? '';
    if (dates.length || !/[+*^×÷(]|\d\s*\/\s*\d|\d\s+-\s+\d/.test(sum)) return undefined;
    return calcWords('scientific-calculator', sum).some((row) => row.value === spoken(sum))
        ? 'scientific-calculator'
        : undefined;
}

export function calcWords(toolId: string, message: string): WordSetting[] {
    const found = PICKS[toolId]?.(withDigits(message), toolId) ?? {};
    return Object.entries(found).flatMap(([key, one]) => {
        if (one === undefined || one === '' || !fieldOf(toolId, key)) return [];
        const { value, words } = typeof one === 'object' ? one : { value: one, words: String(one) };
        const shown = String(value);
        return Number.isNaN(value)
            ? []
            : [{ key, label: labelOf(toolId, key), words, value, shown }];
    });
}

const read = (id: string, ask: string) =>
    calcWords(id, ask)
        .map((row) => `${row.key}=${row.shown}`)
        .sort()
        .join();

console.assert(
    read('bmi-calculator', '5 ft 9 in, 160 lb') === 'height=69,units=US (in, lb),weight=160' &&
        read('emi-calculator', '10000 at 5% for 12 months') ===
            'months=12,principal=10000,rate=5' &&
        read('loan-calculator', '20k at 5% for 3 years') === 'months=36,principal=20000,rate=5' &&
        read('gcd-and-lcm-calculator', 'gcd of 12, 18 and 24') === '' &&
        read('average-calculator', 'average of 1, 2 and 3') === 'list=1, 2, 3' &&
        read('mortgage-calculator', '125000 house, 20% down').includes('down=25000'),
    'the amounts in a sentence go to the fields they belong to, and are never guessed',
);
console.assert(
    calcAsked('what is 12 * (3 + 4)?') === 'scientific-calculator' &&
        calcAsked('20% off 100') === 'discount-calculator' &&
        calcAsked('days between 2026-01-01 and 2026-03-15') === 'date-difference' &&
        ['10.0.0.0/24', '2026-01-01', 'c++ formatter', '555-1234', 'convert png to jpg'].every(
            (ask) => calcAsked(ask) === undefined,
        ),
    'a sum or a date question written plainly finds its calculator',
);
