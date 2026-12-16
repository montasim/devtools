export type BanglaFontStyle = 'Sans serif' | 'Serif' | 'Display' | 'Traditional';

export type BanglaFont = {
    id: string;
    name: string;
    bangla: string;
    maker: string;
    style: BanglaFontStyle;
    licence: string;
    family: string;
    generic: 'sans-serif' | 'serif' | 'cursive';
    weights: number[];
    goodFor: string;
    source: string;
    bundled: boolean;
};

export const BANGLA_SAMPLE = 'আমার সোনার বাংলা, আমি তোমায় ভালোবাসি। ক্ষ জ্ঞ শ্র ত্র ১২৩৪৫৬৭৮৯০';

const OMICRONLAB = 'https://www.omicronlab.com/bangla-fonts.html';
const GOOGLE = 'https://fonts.google.com/specimen/';
const FULL = [400, 500, 600, 700];

export const BANGLA_FONTS: BanglaFont[] = [
    {
        id: 'noto-sans-bengali',
        name: 'Noto Sans Bengali',
        bangla: 'নোটো সান্স বাংলা',
        maker: 'Google · Noto project',
        style: 'Sans serif',
        licence: 'OFL 1.1',
        family: 'Noto Sans Bengali Variable',
        generic: 'sans-serif',
        weights: FULL,
        goodFor: 'Apps, interfaces and long body text',
        source: 'https://fonts.google.com/noto/specimen/Noto+Sans+Bengali',
        bundled: true,
    },
    {
        id: 'hind-siliguri',
        name: 'Hind Siliguri',
        bangla: 'হিন্দ শিলিগুড়ি',
        maker: 'Indian Type Foundry',
        style: 'Sans serif',
        licence: 'OFL 1.1',
        family: 'Hind Siliguri',
        generic: 'sans-serif',
        weights: FULL,
        goodFor: 'Websites, labels and dense text at small sizes',
        source: `${GOOGLE}Hind+Siliguri`,
        bundled: true,
    },
    {
        id: 'anek-bangla',
        name: 'Anek Bangla',
        bangla: 'অনেক বাংলা',
        maker: 'Ek Type',
        style: 'Sans serif',
        licence: 'OFL 1.1',
        family: 'Anek Bangla Variable',
        generic: 'sans-serif',
        weights: FULL,
        goodFor: 'Headlines, branding and modern layouts',
        source: `${GOOGLE}Anek+Bangla`,
        bundled: true,
    },
    {
        id: 'mina',
        name: 'Mina',
        bangla: 'মিনা',
        maker: 'The Mina Project Authors',
        style: 'Sans serif',
        licence: 'OFL 1.1',
        family: 'Mina',
        generic: 'sans-serif',
        weights: [400, 700],
        goodFor: 'Short headings and geometric, technical looks',
        source: `${GOOGLE}Mina`,
        bundled: true,
    },
    {
        id: 'noto-serif-bengali',
        name: 'Noto Serif Bengali',
        bangla: 'নোটো সেরিফ বাংলা',
        maker: 'Google · Noto project',
        style: 'Serif',
        licence: 'OFL 1.1',
        family: 'Noto Serif Bengali Variable',
        generic: 'serif',
        weights: FULL,
        goodFor: 'Articles, books and formal print',
        source: 'https://fonts.google.com/noto/specimen/Noto+Serif+Bengali',
        bundled: true,
    },
    {
        id: 'tiro-bangla',
        name: 'Tiro Bangla',
        bangla: 'তিরো বাংলা',
        maker: 'Tiro Typeworks',
        style: 'Serif',
        licence: 'OFL 1.1',
        family: 'Tiro Bangla',
        generic: 'serif',
        weights: [400],
        goodFor: 'Literary text, poetry and print',
        source: `${GOOGLE}Tiro+Bangla`,
        bundled: true,
    },
    {
        id: 'baloo-da-2',
        name: 'Baloo Da 2',
        bangla: 'বালু দা ২',
        maker: 'Ek Type',
        style: 'Display',
        licence: 'OFL 1.1',
        family: 'Baloo Da 2 Variable',
        generic: 'sans-serif',
        weights: FULL,
        goodFor: 'Friendly headings, children’s books and casual brands',
        source: `${GOOGLE}Baloo+Da+2`,
        bundled: true,
    },
    {
        id: 'alkatra',
        name: 'Alkatra',
        bangla: 'আলকাত্রা',
        maker: 'The Alkatra Project Authors',
        style: 'Display',
        licence: 'OFL 1.1',
        family: 'Alkatra Variable',
        generic: 'sans-serif',
        weights: FULL,
        goodFor: 'Signs, posters and bold display lines',
        source: `${GOOGLE}Alkatra`,
        bundled: true,
    },
    {
        id: 'atma',
        name: 'Atma',
        bangla: 'আত্মা',
        maker: 'Black Foundry',
        style: 'Display',
        licence: 'OFL 1.1',
        family: 'Atma',
        generic: 'cursive',
        weights: FULL,
        goodFor: 'Playful headings and hand-drawn looks',
        source: `${GOOGLE}Atma`,
        bundled: true,
    },
    {
        id: 'galada',
        name: 'Galada',
        bangla: 'গালাদা',
        maker: 'Pablo Impallari · Black Foundry',
        style: 'Display',
        licence: 'OFL 1.1',
        family: 'Galada',
        generic: 'cursive',
        weights: [400],
        goodFor: 'Script titles, invitations and logos',
        source: `${GOOGLE}Galada`,
        bundled: true,
    },
    {
        id: 'kalpurush',
        name: 'Kalpurush',
        bangla: 'কালপুরুষ',
        maker: 'Avro · OmicronLab',
        style: 'Traditional',
        licence: 'Free download',
        family: 'Kalpurush',
        generic: 'sans-serif',
        weights: [400],
        goodFor: 'Documents and news-style body text',
        source: OMICRONLAB,
        bundled: false,
    },
    {
        id: 'solaimanlipi',
        name: 'SolaimanLipi',
        bangla: 'সোলায়মানলিপি',
        maker: 'Ekushey',
        style: 'Traditional',
        licence: 'Free download',
        family: 'SolaimanLipi',
        generic: 'sans-serif',
        weights: [400],
        goodFor: 'Web pages and everyday documents',
        source: OMICRONLAB,
        bundled: false,
    },
    {
        id: 'siyam-rupali',
        name: 'Siyam Rupali',
        bangla: 'সিয়াম রুপালী',
        maker: 'Free Bangla font',
        style: 'Traditional',
        licence: 'Free download',
        family: 'Siyam Rupali',
        generic: 'sans-serif',
        weights: [400],
        goodFor: 'Body text in letters and reports',
        source: OMICRONLAB,
        bundled: false,
    },
];

export function localFamily(font: BanglaFont) {
    return font.bundled ? font.family : `${font.family} Local`;
}

export function fontStack(font: BanglaFont) {
    const names =
        font.bundled && font.family !== font.name ? [font.family, font.name] : [font.name];
    return [...names.map((name) => `'${name}'`), font.generic].join(', ');
}

export function shownWeight(font: BanglaFont, weight: number) {
    return font.weights.reduce((best, each) =>
        Math.abs(each - weight) < Math.abs(best - weight) ? each : best,
    );
}

export function weightNote(font: BanglaFont, weight: number) {
    if (font.weights.includes(weight)) return undefined;
    if (font.weights.length === 1) return 'Regular only';
    return `Only ${font.weights.join(' and ')}; shown at ${shownWeight(font, weight)}`;
}

export function filterFonts(query: string, style: string) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return BANGLA_FONTS.filter(
        (font) =>
            (style === 'All' || font.style === style) &&
            words.every((word) =>
                [font.name, font.bangla, font.maker, font.goodFor, font.style]
                    .join(' ')
                    .toLowerCase()
                    .includes(word),
            ),
    );
}

function googleImport(font: BanglaFont) {
    const family = font.name.replaceAll(' ', '+');
    const weights = font.weights.length > 1 ? `:wght@${font.weights.join(';')}` : '';
    return `@import url('https://fonts.googleapis.com/css2?family=${family}${weights}&display=swap');`;
}

export function fontsCss(fonts: BanglaFont[]) {
    const imports = fonts.filter((font) => font.bundled).map(googleImport);
    const rules = fonts.map(
        (font) => `.font-${font.id} {\n    font-family: ${fontStack(font)};\n}`,
    );
    return [...(imports.length ? [imports.join('\n')] : []), ...rules].join('\n\n') + '\n';
}

console.assert(BANGLA_FONTS.length === 13, 'thirteen fonts');
console.assert(filterFonts('', 'Traditional').length === 3, 'three traditional fonts');
console.assert(filterFonts('poster', 'All')[0]?.id === 'alkatra', 'search reads the use');
console.assert(filterFonts('গালাদা', 'All')[0]?.id === 'galada', 'search reads the Bangla name');
console.assert(weightNote(BANGLA_FONTS[5], 700) === 'Regular only', 'one-weight fonts say so');
console.assert(shownWeight(BANGLA_FONTS[3], 600) === 700, 'nearest real weight');
console.assert(
    fontStack(BANGLA_FONTS[0]) === "'Noto Sans Bengali Variable', 'Noto Sans Bengali', sans-serif",
    'variable fonts keep the plain name as a fallback',
);
console.assert(
    fontsCss([BANGLA_FONTS[10]]) ===
        ".font-kalpurush {\n    font-family: 'Kalpurush', sans-serif;\n}\n",
    'device fonts have no import',
);
