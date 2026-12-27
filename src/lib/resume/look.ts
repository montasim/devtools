import { DATE_LOOKS } from '@/lib/resume/model';
import {
    FONTS,
    TEMPLATE_NAMES,
    TEMPLATES,
    type FontName,
    type TemplateName,
} from '@/lib/resume/templates';

export const SPACINGS = ['Compact', 'Normal', 'Roomy'] as const;
export const PAPERS = ['A4', 'US Letter'] as const;
export const ALIGNS = ['Left', 'Justified'] as const;

export type Look = {
    template: TemplateName;
    color: string;
    headingFont: FontName;
    bodyFont: FontName;
    spacing: (typeof SPACINGS)[number];
    dates: string;
    paper: (typeof PAPERS)[number];
    align: (typeof ALIGNS)[number];
    showPhoto: boolean;
};

export type Saved = Record<string, unknown>;

const oneOf = <Name extends string>(list: readonly Name[], value: unknown, start: Name): Name =>
    list.find((one) => one === value) ?? start;

export function readLook(saved: Saved): Look {
    const template = oneOf(TEMPLATE_NAMES, saved.template, 'Professional');
    const { colors, fonts } = TEMPLATES[template];
    return {
        template,
        color: /^#[\da-f]{6}$/i.test(String(saved.color)) ? String(saved.color) : colors[0],
        headingFont: oneOf(FONTS, saved.headingFont, fonts[0]),
        bodyFont: oneOf(FONTS, saved.bodyFont, fonts[1]),
        spacing: oneOf(SPACINGS, saved.spacing, 'Normal'),
        dates: oneOf(DATE_LOOKS, saved.dates, 'Mar 2024'),
        paper: oneOf(PAPERS, saved.paper, 'A4'),
        align: oneOf(ALIGNS, saved.align, 'Left'),
        showPhoto: saved.showPhoto === true,
    };
}

export const lookOf = (template: TemplateName) => ({
    template,
    color: TEMPLATES[template].colors[0],
    headingFont: TEMPLATES[template].fonts[0],
    bodyFont: TEMPLATES[template].fonts[1],
});
