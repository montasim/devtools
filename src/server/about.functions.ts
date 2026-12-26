import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';

import ABOUT from '@/data/tool-about.json' with { type: 'json' };
import { currentLanguage, numbersApart, t } from '@/lib/language';
import { digitsIn, type Language } from '@/lib/language-forms';
import type { ToolAboutText } from '@/lib/tool-about';

const NAME = /^[a-z][a-z0-9:-]*$/;

type Guides = { default: Record<string, string> };
const GUIDES: Record<Exclude<Language, 'en'>, () => Promise<Guides>> = {
    bn: () => import('@/i18n/bn-guides.json'),
    es: () => import('@/i18n/es-guides.json'),
    hi: () => import('@/i18n/hi-guides.json'),
    ar: () => import('@/i18n/ar-guides.json'),
    fr: () => import('@/i18n/fr-guides.json'),
};

const inLanguage = <Part>(part: Part, language: Language, guides: Guides['default']): Part => {
    if (typeof part === 'string') {
        if (NAME.test(part)) return part;
        const { key, values } = numbersApart(part);
        const exact = guides[part] as string | undefined;
        const guide = guides[key] as string | undefined;
        const words =
            exact ?? guide?.replace(/\{\{(\w+)\}\}/g, (_, name: string) => String(values[name]));
        return (words ? digitsIn(language, words) : t(part)) as Part;
    }
    if (Array.isArray(part))
        return part.map((one: unknown) => inLanguage(one, language, guides)) as Part;
    if (!part || typeof part !== 'object') return part;
    return Object.fromEntries(
        Object.entries(part).map(([name, value]) => [
            name,
            inLanguage(value as unknown, language, guides),
        ]),
    ) as Part;
};

export const toolAbout = createServerFn({ method: 'GET' })
    .validator(z.string().regex(/^[a-z0-9-]{1,80}$/))
    .handler(async ({ data }) => {
        const language = currentLanguage();
        const about = (ABOUT as unknown as Record<string, ToolAboutText>)[data] ?? null;
        return language === 'en'
            ? about
            : inLanguage(about, language, (await GUIDES[language]()).default);
    });
