import TIPS from '@/data/start-tips.json';

export function tipAt(at: number, phone: boolean) {
    const fitting = phone ? TIPS.filter((one) => !one.keys) : TIPS;
    return fitting[Math.floor(at / 1000) % fitting.length]?.tip ?? '';
}

console.assert(tipAt(0, false) !== tipAt(1000, false), 'the tip changes between visits');
console.assert(!/Press/.test(tipAt(0, true)), 'a phone gets no keyboard tip');
