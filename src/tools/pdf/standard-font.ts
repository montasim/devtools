import { StandardFonts } from 'pdf-lib';

const FAMILIES = [
    {
        test: /mono|courier|consol|menlo/i,
        fonts: [
            StandardFonts.Courier,
            StandardFonts.CourierBold,
            StandardFonts.CourierOblique,
            StandardFonts.CourierBoldOblique,
        ],
    },
    {
        test: /^(?!.*sans).*(serif|times|georgia|garamond|cambria|book|roman)/i,
        fonts: [
            StandardFonts.TimesRoman,
            StandardFonts.TimesRomanBold,
            StandardFonts.TimesRomanItalic,
            StandardFonts.TimesRomanBoldItalic,
        ],
    },
    {
        test: /./,
        fonts: [
            StandardFonts.Helvetica,
            StandardFonts.HelveticaBold,
            StandardFonts.HelveticaOblique,
            StandardFonts.HelveticaBoldOblique,
        ],
    },
];

export function standardFont(family: string, bold: boolean, italic: boolean) {
    const [first = ''] = family.split(',');
    const found = FAMILIES.find((one) => one.test.test(first)) ?? FAMILIES[2];
    return found?.fonts[(bold ? 1 : 0) + (italic ? 2 : 0)] ?? StandardFonts.Helvetica;
}

console.assert(
    standardFont('"Times New Roman", serif', true, false) === StandardFonts.TimesRomanBold &&
        standardFont('Open Sans, serif', false, false) === StandardFonts.Helvetica,
    'fonts map to the nearest standard one',
);
