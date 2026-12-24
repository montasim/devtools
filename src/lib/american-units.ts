export const americanUnit = (text: string) =>
    text.replace(
        /(m)etre(s?)\b|(l)itre(s?)\b/gi,
        (_, m?: string, ms?: string, l?: string, ls?: string) =>
            m ? `${m}eter${ms ?? ''}` : `${l ?? ''}iter${ls ?? ''}`,
    );

export function currentChoice(choices: readonly string[] | undefined, value: string) {
    if (!choices || choices.includes(value)) return value;
    const renamed = americanUnit(value).toLowerCase();
    return choices.find((choice) => choice.toLowerCase() === renamed) ?? value;
}

console.assert(
    currentChoice(['Meters', 'Square kilometers'], 'Square kilometres') === 'Square kilometers' &&
        currentChoice(['Milliliters'], 'Millilitres') === 'Milliliters' &&
        currentChoice(['Auto'], 'Metres') === 'Metres' &&
        currentChoice(undefined, 'The metre') === 'The metre',
    'units saved or sent in their old spelling still find their choice',
);
