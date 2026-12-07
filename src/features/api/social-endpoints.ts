import { z } from 'zod';

import { SOCIAL_TEXT_SLUGS, SOCIAL_TEXT_SPECS, type SocialTextSlug } from '@/features/social/specs';
import {
    HASHTAG_CASE,
    NUMBERING,
    SOCIAL_MAX_TEXT,
    SOCIAL_TEXT_DEFAULTS,
    TAG_SEPARATOR,
    socialOutput,
    type SocialTextOptions,
} from '@/features/social/text';
import type { Endpoint } from './endpoint';

const defaults = SOCIAL_TEXT_DEFAULTS;
const caption = z.strictObject({
    safeLines: z.boolean().default(defaults.safeLines).describe('Preserve blank lines when pasted'),
    trimLines: z.boolean().default(defaults.trimLines),
    collapseSpaces: z.boolean().default(defaults.collapseSpaces),
    moveHashtags: z.boolean().default(defaults.moveHashtags),
    separator: z.enum(TAG_SEPARATOR).default(defaults.separator),
});
const campaignField = z.string().trim().min(1).max(250);
const optionalCampaignField = z.string().trim().max(250).default('');
const options = {
    'character-counter': z.strictObject({}),
    caption,
    'line-breaks': caption,
    hashtags: z.strictObject({
        hashtagCase: z.enum(HASHTAG_CASE).default(defaults.hashtagCase),
        maximum: z.number().int().min(1).max(200).default(defaults.maximum),
        sort: z.boolean().default(defaults.sort),
    }),
    thread: z.strictObject({
        platform: z.enum(['x', 'threads', 'bluesky', 'mastodon', 'sms']).default(defaults.platform),
        numbering: z.enum(NUMBERING).default(defaults.numbering),
    }),
    'url-cleaner': z.strictObject({
        allParams: z.boolean().default(defaults.allParams),
        removeFragment: z.boolean().default(defaults.removeFragment),
    }),
    utm: z.strictObject({
        source: campaignField,
        medium: campaignField,
        campaign: campaignField,
        id: optionalCampaignField,
        term: optionalCampaignField,
        content: optionalCampaignField,
    }),
} satisfies Record<SocialTextSlug, z.ZodType>;
const examples: Record<SocialTextSlug, string> = {
    'character-counter': 'Hello from DevTools!',
    caption: 'A new release.\n\nSee what changed! #DevTools',
    'line-breaks': 'First paragraph\n\nSecond paragraph',
    hashtags: 'Open source, DevTools, Open Source',
    thread: 'The release is live. ' + 'Try the new browser tools today. '.repeat(12).trim(),
    'url-cleaner': 'https://example.com/post?utm_source=email&id=42#details',
    utm: 'https://example.com/pricing?plan=starter#compare',
};

export const SOCIAL_ENDPOINTS: Endpoint[] = SOCIAL_TEXT_SLUGS.map((slug) => {
    const input = examples[slug];
    const exampleOptions =
        slug === 'utm' ? { source: 'newsletter', medium: 'email', campaign: 'spring launch' } : {};
    return {
        slug,
        task: `social-${slug}` as const,
        summary: SOCIAL_TEXT_SPECS[slug].label,
        description: SOCIAL_TEXT_SPECS[slug].description + '.',
        input: 'text',
        inputAbout:
            slug === 'utm' || slug === 'url-cleaner' ? 'HTTP or HTTPS URL' : 'Text to process',
        maxInput: SOCIAL_MAX_TEXT,
        output: 'text',
        options: options[slug],
        run: (settings, value) => {
            const social = socialOutput(slug, value, {
                ...defaults,
                ...(settings as Partial<SocialTextOptions>),
            });
            return {
                social,
                view: { kind: 'code', text: social.output, language: 'text' },
                copy: social.output,
                filename: slug + '.txt',
                mime: 'text/plain',
            };
        },
        shape: ({ result }) =>
            (result as typeof result & { social: ReturnType<typeof socialOutput> }).social,
        example: {
            body: { input, ...(slug === 'utm' && { options: exampleOptions }) },
            result: socialOutput(slug, input, { ...defaults, ...exampleOptions }),
        },
    } satisfies Endpoint;
});
