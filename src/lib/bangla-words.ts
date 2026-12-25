const UNDER_HUNDRED =
    'শূন্য এক দুই তিন চার পাঁচ ছয় সাত আট নয় দশ এগারো বারো তেরো চৌদ্দ পনেরো ষোলো সতেরো আঠারো উনিশ বিশ একুশ বাইশ তেইশ চব্বিশ পঁচিশ ছাব্বিশ সাতাশ আটাশ ঊনত্রিশ ত্রিশ একত্রিশ বত্রিশ তেত্রিশ চৌত্রিশ পঁয়ত্রিশ ছত্রিশ সাঁইত্রিশ আটত্রিশ ঊনচল্লিশ চল্লিশ একচল্লিশ বিয়াল্লিশ তেতাল্লিশ চুয়াল্লিশ পঁয়তাল্লিশ ছেচল্লিশ সাতচল্লিশ আটচল্লিশ ঊনপঞ্চাশ পঞ্চাশ একান্ন বায়ান্ন তিপ্পান্ন চুয়ান্ন পঞ্চান্ন ছাপ্পান্ন সাতান্ন আটান্ন ঊনষাট ষাট একষট্টি বাষট্টি তেষট্টি চৌষট্টি পঁয়ষট্টি ছেষট্টি সাতষট্টি আটষট্টি ঊনসত্তর সত্তর একাত্তর বাহাত্তর তিয়াত্তর চুয়াত্তর পঁচাত্তর ছিয়াত্তর সাতাত্তর আটাত্তর ঊনআশি আশি একাশি বিরাশি তিরাশি চুরাশি পঁচাশি ছিয়াশি সাতাশি অষ্টআশি ঊননব্বই নব্বই একানব্বই বিরানব্বই তিরানব্বই চুরানব্বই পঁচানব্বই ছিয়ানব্বই সাতানব্বই আটানব্বই নিরানব্বই'.split(
        ' ',
    );

const SCALES: [bigint, string][] = [
    [10_000_000n, 'কোটি'],
    [100_000n, 'লাখ'],
    [1000n, 'হাজার'],
    [100n, 'শত'],
];

const MONEY: Record<string, [string, string] | undefined> = {
    USD: ['ডলার', 'সেন্ট'],
    EUR: ['ইউরো', 'সেন্ট'],
    GBP: ['পাউন্ড', 'পেনি'],
    BDT: ['টাকা', 'পয়সা'],
    INR: ['রুপি', 'পয়সা'],
};

function whole(value: bigint): string {
    const scale = SCALES.find(([size]) => value >= size);
    if (!scale) return UNDER_HUNDRED[Number(value)] ?? '';
    const [size, name] = scale;
    const rest = value % size;
    return `${whole(value / size)} ${name}${rest ? ` ${whole(rest)}` : ''}`;
}

export function banglaNumberWords(written: string) {
    const read = /^(?:([A-Z]{3}) )?([-−]?)([\d,]+)(?:\.(\d+))?/.exec(written);
    if (!read) return undefined;
    const [, currency = '', minus, digits = '0', part = ''] = read;
    const said = `${minus ? 'মাইনাস ' : ''}${whole(BigInt(digits.replaceAll(',', '')))}`;
    const money = MONEY[currency];
    if (money)
        return `${said} ${money[0]}${Number(part) ? ` ${whole(BigInt(part))} ${money[1]}` : ''}`;
    return part
        ? `${said} দশমিক ${[...part].map((digit) => UNDER_HUNDRED[Number(digit)]).join(' ')}`
        : said;
}

console.assert(UNDER_HUNDRED.length === 100, 'every number under a hundred has its word');
console.assert(
    banglaNumberWords('BDT 12,345,678.50') ===
        'এক কোটি তেইশ লাখ পঁয়তাল্লিশ হাজার ছয় শত আটাত্তর টাকা পঞ্চাশ পয়সা',
    'an amount is said with lakh and crore',
);
