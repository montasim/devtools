import fontkit from '@pdf-lib/fontkit';
import type { PDFDocument } from 'pdf-lib';

type Subset = { loca: { version?: number }; _addGlyph?: (id: number) => number };

const LONG_OFFSETS = 1;

export const wholeLetters: Parameters<PDFDocument['registerFontkit']>[0] = {
    create: (bytes, name) => {
        const font = fontkit.create(bytes, name);
        const start = font.createSubset.bind(font);
        font.createSubset = () => {
            const made = start();
            const subset = made as unknown as Subset;
            const add = subset._addGlyph?.bind(made);
            if (add)
                subset._addGlyph = (id) => {
                    subset.loca.version = LONG_OFFSETS;
                    return add(id);
                };
            return made;
        };
        return font;
    },
};
