const TOPICS: Record<string, string[]> = {
    Delivery: [
        'parcel',
        'package',
        'shipping',
        'shipped',
        'ship',
        'delivery',
        'delivered',
        'deliver',
        'arrived',
        'arrive',
        'arrives',
        'courier',
        'tracking',
        'days',
        'took',
        'longer',
        'promised',
        'late',
        'post',
        'dispatch',
    ],
    Payment: [
        'charged',
        'charge',
        'refund',
        'refunded',
        'card',
        'paid',
        'pay',
        'payment',
        'price',
        'invoice',
        'twice',
        'money',
        'billing',
        'bill',
        'cost',
    ],
    Product: ['broken', 'quality', 'size', 'colour', 'color', 'fits', 'damaged', 'missing', 'item'],
    Support: ['support', 'help', 'reply', 'answer', 'email', 'call', 'agent', 'chat', 'service'],
    Praise: [
        'lovely',
        'thrilled',
        'great',
        'love',
        'perfect',
        'happy',
        'excellent',
        'beautiful',
        'packaging',
    ],
};

const NEGATIVE = new Set([
    'late',
    'twice',
    'longer',
    'still',
    'hasn’t',
    "hasn't",
    'never',
    'broken',
    'damaged',
    'missing',
    'wrong',
    'slow',
    'bad',
    'worst',
    'not',
    'no',
    'charged',
]);
const POSITIVE = new Set([
    'lovely',
    'thrilled',
    'great',
    'love',
    'perfect',
    'happy',
    'excellent',
    'thanks',
]);

const STOP = new Set(
    'a an and are as at be but by for from had has have i in is it its me my of on or our so than that the their them then there this to too was we were what when which who will with you your far one'.split(
        ' ',
    ),
);

export const CLOSENESS: Record<string, number> = { Loose: 0.3, Balanced: 0.6, Close: 0.95 };

const words = (line: string) => line.toLowerCase().match(/[\p{L}\p{N}’']+/gu) ?? [];

type Profile = { topics: Record<string, number>; mood: number; content: Set<string> };

function profile(line: string): Profile {
    const all = words(line);
    const topics: Record<string, number> = {};
    for (const [topic, list] of Object.entries(TOPICS))
        for (const word of all) if (list.includes(word)) topics[topic] = (topics[topic] ?? 0) + 1;
    const mood =
        all.filter((word) => POSITIVE.has(word)).length -
        all.filter((word) => NEGATIVE.has(word)).length;
    return {
        topics,
        mood: Math.sign(mood),
        content: new Set(all.filter((word) => !STOP.has(word))),
    };
}

function cosine(a: Record<string, number>, b: Record<string, number>) {
    const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
    let dot = 0;
    let left = 0;
    let right = 0;
    for (const key of keys) {
        dot += (a[key] ?? 0) * (b[key] ?? 0);
        left += (a[key] ?? 0) ** 2;
        right += (b[key] ?? 0) ** 2;
    }
    return left && right ? dot / Math.sqrt(left * right) : 0;
}

function similarity(a: Profile, b: Profile) {
    const shared = [...a.content].filter((word) => b.content.has(word)).length;
    const union = new Set([...a.content, ...b.content]).size;
    return (
        0.6 * cosine(a.topics, b.topics) +
        (a.mood !== 0 && a.mood === b.mood ? 0.3 : 0) +
        0.1 * (union ? shared / union : 0)
    );
}

const clean = (lines: string[]) => lines.map((line) => line.trim()).filter(Boolean);

function groupName(members: Profile[]) {
    const totals: Record<string, number> = {};
    for (const member of members)
        for (const [topic, count] of Object.entries(member.topics))
            totals[topic] = (totals[topic] ?? 0) + count;
    const top = Object.entries(totals).sort((a, b) => b[1] - a[1])[0]?.[0];
    if (top && members.every((member) => member.topics[top])) return top;
    const mood = members.reduce((sum, member) => sum + member.mood, 0);
    return mood < 0 ? 'Complaints' : mood > 0 ? 'Praise' : 'Other';
}

export function groupByMeaning(lines: string[], closeness: string) {
    const limit = CLOSENESS[closeness] ?? 0.6;
    const groups: { lines: string[]; profiles: Profile[] }[] = [];
    for (const line of clean(lines)) {
        const own = profile(line);
        const scored = groups.map((group) => ({
            group,
            score:
                group.profiles.reduce((sum, member) => sum + similarity(own, member), 0) /
                group.profiles.length,
        }));
        const best = scored.sort((a, b) => b.score - a.score)[0];
        if (best && best.score >= limit) {
            best.group.lines.push(line);
            best.group.profiles.push(own);
        } else groups.push({ lines: [line], profiles: [own] });
    }
    return groups.map((group) => ({ name: groupName(group.profiles), lines: group.lines }));
}

export function similarLines(lines: string[], closeness: string) {
    const limit = CLOSENESS[closeness] ?? 0.6;
    const list = clean(lines);
    const profiles = list.map(profile);
    const pairs: { score: number; a: string; b: string }[] = [];
    for (let i = 0; i < list.length; i++)
        for (let j = i + 1; j < list.length; j++) {
            const score = similarity(profiles[i] as Profile, profiles[j] as Profile);
            if (score >= limit) pairs.push({ score, a: list[i] as string, b: list[j] as string });
        }
    return pairs.sort((a, b) => b.score - a.score);
}

export function keyPhrases(lines: string[], count: number) {
    const tally = new Map<string, number>();
    const add = (phrase: string) => tally.set(phrase, (tally.get(phrase) ?? 0) + 1);
    for (const line of clean(lines))
        for (const chunk of line.split(/[,.;:!?()]+/)) {
            const all = words(chunk);
            all.forEach((word, index) => {
                if (STOP.has(word) || word.length < 3) return;
                add(word);
                const next = all[index + 1];
                if (next && !STOP.has(next) && next.length >= 3) add(`${word} ${next}`);
            });
        }
    const ranked = [...tally.entries()].sort(
        (a, b) => b[1] - a[1] || b[0].split(' ').length - a[0].split(' ').length,
    );
    const picked: [string, number][] = [];
    for (const [phrase, times] of ranked) {
        if (picked.length >= count) break;
        if (picked.some(([taken]) => taken.split(' ').includes(phrase))) continue;
        picked.push([phrase, times]);
    }
    return picked;
}

const FEEDBACK = [
    'The parcel arrived three days late.',
    'I was charged twice for one order.',
    'Lovely packaging, my daughter was thrilled.',
    'Shipping took far longer than promised.',
    'The refund still hasn’t reached my card.',
];
console.assert(groupByMeaning(FEEDBACK, 'Balanced').length === 3, 'balanced finds three groups');
console.assert(groupByMeaning(FEEDBACK, 'Close').length === 5, 'close keeps every line apart');
console.assert(groupByMeaning(FEEDBACK, 'Loose').length === 2, 'loose joins the complaints');
console.assert(
    similarLines(FEEDBACK, 'Loose').length > similarLines(FEEDBACK, 'Balanced').length,
    'looser finds more pairs',
);
console.assert(
    keyPhrases(FEEDBACK, 5).length === 5 && keyPhrases(FEEDBACK, 15).length > 5,
    'phrase count limits the list',
);
