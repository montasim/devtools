const STRONG_BITS = 128;

export const strengthOf = (summary: string[]) => {
    const found = summary.map((part) => /^(\d+) bits · (.+)$/.exec(part)).find(Boolean);
    if (!found) return undefined;
    const bits = Number(found[1]);
    return {
        value: `${bits} bits · ${found[2]}`,
        percent: Math.max(4, Math.min(100, Math.round((bits / STRONG_BITS) * 100))),
    };
};

export const labelOf = (summary: string[]) =>
    summary.filter((part) => !/^\d+ bits · /.test(part)).join(' · ');

console.assert(
    strengthOf(['1 password', '64 bits · Strong'])?.percent === 50 &&
        labelOf(['1 password', '64 bits · Strong']) === '1 password',
    'the strength is read apart from the label',
);
