function channel(value: number) {
    const unit = value / 255;
    return unit <= 0.03928 ? unit / 12.92 : ((unit + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string) {
    const clean = hex.replace('#', '');
    const [red, green, blue] = [0, 2, 4].map((start) =>
        parseInt(clean.slice(start, start + 2), 16),
    );
    return 0.2126 * channel(red) + 0.7152 * channel(green) + 0.0722 * channel(blue);
}

export function contrastRatio(first: string, second: string) {
    const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
    return (light + 0.05) / (dark + 0.05);
}

console.assert(Math.round(contrastRatio('#000000', '#ffffff')) === 21, 'black on white is 21 : 1');
console.assert(contrastRatio('#777777', '#777777') === 1, 'same colour is 1 : 1');
