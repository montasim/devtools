import { rgb, SCENE_AREAS, type SceneBlock } from '@/lib/photo-effects';

const SHAPES: [SceneBlock, number, number, number, number, 'rect' | 'oval'][] = [
    ['backdrop', 0, 0, 100, 100, 'rect'],
    ['left', 0, 0, 22, 100, 'rect'],
    ['right', 60, 0, 100, 100, 'rect'],
    ['body', 41, 47, 63, 77, 'rect'],
    ['face', 44, 36, 60, 49, 'oval'],
    ['laptop', 41, 43, 65, 59, 'rect'],
];

const COLOURS = Object.fromEntries(SCENE_AREAS.map(([block, color]) => [block, color])) as Record<
    SceneBlock,
    string
>;

const PLAIN = ' .:-=+*#%@';

const RAMPS: Record<string, string> = {
    'Plain ASCII': ' .:-=+*#%@',
    'Unicode blocks': ' ░▒▓█',
};

function colourAt(x: number, y: number) {
    let found: SceneBlock = 'backdrop';
    for (const [block, left, top, right, bottom, shape] of SHAPES) {
        const inside =
            shape === 'oval'
                ? ((x - (left + right) / 2) / ((right - left) / 2)) ** 2 +
                      ((y - (top + bottom) / 2) / ((bottom - top) / 2)) ** 2 <=
                  1
                : x >= left && x < right && y >= top && y < bottom;
        if (inside) found = block;
    }
    return COLOURS[found];
}

export function asciiArt(columns: number, mode: string, invert: boolean) {
    const rows = Math.max(1, Math.round(columns * (2796 / 1290) * 0.5));
    const ramp = RAMPS[mode] ?? PLAIN;
    const lines: string[] = [];
    for (let row = 0; row < rows; row++) {
        let line = '';
        let run = '';
        let runColour = '';
        for (let column = 0; column < columns; column++) {
            const colour = colourAt(((column + 0.5) / columns) * 100, ((row + 0.5) / rows) * 100);
            const [r, g, b] = rgb(colour);
            const light = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
            const dark = invert ? light : 1 - light;
            const char = ramp.charAt(
                Math.min(ramp.length - 1, Math.round(dark * (ramp.length - 1))),
            );
            if (mode !== 'Colored HTML') {
                line += char;
                continue;
            }
            const htmlChar = PLAIN.charAt(Math.min(9, Math.round(dark * 9))).replace(' ', '&nbsp;');
            if (colour !== runColour && run) {
                line += `<span style="color:${runColour}">${run}</span>`;
                run = '';
            }
            runColour = colour;
            run += htmlChar;
        }
        if (run) line += `<span style="color:${runColour}">${run}</span>`;
        lines.push(line);
    }
    return lines;
}

const BASE64_BODY = [
    'iVBORw0KGgoAAAANSUhEUgAABQoAAAr8CAYAAAB',
    'kKvLVAAAAAXNSR0IArs4c6QAAIABJREFUeF7svQm4XUWVNvzWqb3PufdmIg',
    'ESBpkJCARFRVBRwQEVFZHBqZ3aCXEeW+222+6vbW1tbVu7bVsbRwyKDILz',
    'iCAqIMiMDAJCSEJIQnJzz9m76n++d1Wtfe65N8M5JyFJ/9/z1H7O3XXqVNW',
    '…',
];

export function base64Lines(output: string) {
    return output === 'Data URL'
        ? [`data:image/png;base64,${BASE64_BODY[0]}`, ...BASE64_BODY.slice(1)]
        : BASE64_BODY;
}

console.assert(asciiArt(32, 'Plain ASCII', false).length === 35, 'rows follow the columns');
console.assert(
    asciiArt(8, 'Plain ASCII', false)[0] !== asciiArt(8, 'Plain ASCII', true)[0],
    'invert swaps light and dark',
);
console.assert(asciiArt(8, 'Colored HTML', false)[0]?.startsWith('<span'), 'HTML is coloured');
console.assert(base64Lines('Data URL')[0]?.startsWith('data:'), 'data URL has a prefix');
