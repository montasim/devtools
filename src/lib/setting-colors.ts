export const ACCENTS = ['#21804f', '#3e63dd', '#8e4ec6', '#d6409f', '#e54d2e', '#ab6400'];

export const PLAIN_BACKGROUND = '#ffffff';

const COLOR_NAMES: Record<string, string> = {
    '#21804f': 'Green',
    '#3e63dd': 'Blue',
    '#8e4ec6': 'Violet',
    '#d6409f': 'Pink',
    '#e54d2e': 'Red',
    '#ab6400': 'Amber',
    [PLAIN_BACKGROUND]: 'White or black',
};

export const colorName = (color: string) => COLOR_NAMES[color] ?? color;
