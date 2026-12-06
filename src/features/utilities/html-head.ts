import { z } from 'zod';

import { escapeHtml } from '@/features/json/engine/types';

export const HEAD_ROBOTS = [
    { value: 'default', label: 'Use crawler defaults' },
    { value: 'noindex', label: 'Do not index' },
    { value: 'nofollow', label: 'Do not follow links' },
    { value: 'noindex, nofollow', label: 'Do not index or follow links' },
] as const;

const robotsValues = HEAD_ROBOTS.map((option) => option.value);

export const HEAD_LIMITS = {
    title: 300,
    description: 1000,
    url: 2048,
    imageAlt: 420,
};

function isWebUrl(value: string) {
    if (!/^https?:\/\/[^/\\]/i.test(value) || /[\s\\]/.test(value)) return false;
    try {
        const url = new URL(value);
        return !url.username && !url.password;
    } catch {
        return false;
    }
}

const webUrl = (label: string) =>
    z
        .string()
        .trim()
        .max(HEAD_LIMITS.url)
        .refine((value) => !value || isWebUrl(value), `Enter an absolute HTTP(S) ${label}.`)
        .default('');

export const headOptions = z
    .object({
        title: z
            .string()
            .trim()
            .min(1, 'Enter a page title.')
            .max(HEAD_LIMITS.title)
            .describe('Page title'),
        description: z
            .string()
            .trim()
            .max(HEAD_LIMITS.description)
            .default('')
            .describe('Page description'),
        canonical: webUrl('canonical URL').describe('Preferred absolute page URL'),
        favicon: z
            .string()
            .trim()
            .max(HEAD_LIMITS.url)
            .refine(
                (value) => !value || /^\/(?![/\\])[^\s\\]*$/.test(value) || isWebUrl(value),
                'Enter an HTTP(S) favicon URL or a path starting with one slash.',
            )
            .default('')
            .describe('Favicon URL or root-relative path'),
        robots: z.enum(robotsValues).default('default').describe('Crawler directives'),
        social: z.boolean().default(false).describe('Include Open Graph tags for a website'),
        image: z
            .string()
            .trim()
            .max(HEAD_LIMITS.url)
            .default('')
            .describe('Absolute social image URL'),
        imageAlt: z
            .string()
            .trim()
            .max(HEAD_LIMITS.imageAlt)
            .default('')
            .describe('Social image alt text'),
    })
    .superRefine(({ social, canonical, image }, ctx) => {
        if (!social) return;
        if (!canonical)
            ctx.addIssue({
                code: 'custom',
                path: ['canonical'],
                message: 'Social tags need a canonical URL.',
            });
        if (!image)
            ctx.addIssue({
                code: 'custom',
                path: ['image'],
                message: 'Social tags need an image URL.',
            });
        else if (!isWebUrl(image))
            ctx.addIssue({
                code: 'custom',
                path: ['image'],
                message: 'Enter an absolute HTTP(S) social image URL.',
            });
    });

export type HeadOptions = z.infer<typeof headOptions>;

/** Build a head block as text. All user-entered text and attribute values are escaped. */
export function generateHead(options: HeadOptions): string {
    const { title, description, canonical, favicon, robots, social, image, imageAlt } = options;
    const lines = [
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1">',
        `<title>${escapeHtml(title)}</title>`,
    ];
    if (description) lines.push(`<meta name="description" content="${escapeHtml(description)}">`);
    if (canonical) lines.push(`<link rel="canonical" href="${escapeHtml(canonical)}">`);
    if (favicon) lines.push(`<link rel="icon" href="${escapeHtml(favicon)}">`);
    if (robots !== 'default') lines.push(`<meta name="robots" content="${robots}">`);
    if (social) {
        lines.push(
            `<meta property="og:title" content="${escapeHtml(title)}">`,
            '<meta property="og:type" content="website">',
            `<meta property="og:url" content="${escapeHtml(canonical)}">`,
            `<meta property="og:image" content="${escapeHtml(image)}">`,
        );
        if (imageAlt)
            lines.push(`<meta property="og:image:alt" content="${escapeHtml(imageAlt)}">`);
        if (description)
            lines.push(`<meta property="og:description" content="${escapeHtml(description)}">`);
    }
    return ['<head>', ...lines.map((line) => `  ${line}`), '</head>'].join('\n');
}
