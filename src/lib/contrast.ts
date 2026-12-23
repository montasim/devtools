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

export function nearestPassing(text: string, background: string, needs: number) {
    const parts = [1, 3, 5].map((start) => parseInt(text.slice(start, start + 2), 16));
    const toward = (end: number) => {
        for (let step = 1; step <= 100; step++) {
            const hex = `#${parts
                .map((part) =>
                    Math.round(part + ((end - part) * step) / 100)
                        .toString(16)
                        .padStart(2, '0'),
                )
                .join('')}`;
            if (contrastRatio(hex, background) >= needs) return { hex, step };
        }
        return undefined;
    };
    return [toward(0), toward(255)]
        .filter((one) => one !== undefined)
        .sort((a, b) => a.step - b.step)[0]?.hex;
}

console.assert(
    contrastRatio(nearestPassing('#777777', '#ffffff', 4.5) ?? '', '#ffffff') >= 4.5,
    'the nearest passing colour passes',
);
