import { z } from 'zod';

import { ALIGNS, PAPERS, readLook, SPACINGS } from '@/lib/resume/look';
import {
    DATE_LOOKS,
    hasContent,
    isStarted,
    orderOf,
    readResume,
    RESUME_TOOL,
    resumeText,
    SECTION_IDS,
} from '@/lib/resume/model';
import { FONTS, TEMPLATE_NAMES, templateOf } from '@/lib/resume/templates';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';

const values = z.record(z.string(), z.union([z.string(), z.number(), z.boolean()]));
const part = z.strictObject({ id: z.string().optional(), v: values });
const section = z.enum(SECTION_IDS);

const written = z.strictObject({
    name: z.string().optional(),
    contact: values.optional().describe('name, headline, email, phone and location'),
    links: z.array(part).optional().describe('Each v has a kind and a url'),
    on: z.array(section).optional().describe('The sections to show; every filled one if left out'),
    order: z.array(section).optional(),
    titles: z.partialRecord(section, z.string()).optional().describe('Your own section headings'),
    texts: z
        .partialRecord(section, z.string())
        .optional()
        .describe('summary, interests and affiliations'),
    entries: z
        .partialRecord(section, z.array(part.extend({ roles: z.array(part).optional() })))
        .optional()
        .describe('Every other section; jobs hold their roles'),
    onRequest: z.boolean().optional(),
});

const options = z.object({
    resume: z
        .union([z.string().max(400_000), written])
        .default('')
        .describe('The resume: contact, links, texts and entries by section'),
    template: z.enum(TEMPLATE_NAMES).default('Professional').describe('The layout to use'),
    color: z
        .string()
        .regex(/^#[\da-f]{6}$/i)
        .optional()
        .describe('The color of the headings'),
    headingFont: z.enum(FONTS).optional().describe('The font of the headings'),
    bodyFont: z.enum(FONTS).optional().describe('The font of the text'),
    spacing: z.enum(SPACINGS).default('Normal').describe('The space between the parts'),
    dates: z.enum(DATE_LOOKS).default('Mar 2024').describe('How dates are written'),
    paper: z.enum(PAPERS).default('A4').describe('The paper size'),
    align: z.enum(ALIGNS).default('Left').describe('How lines of text end'),
    format: z
        .enum(['Text', 'Word'])
        .default('Text')
        .describe('Plain text, or a Word file (.docx) as Base64'),
    showPhoto: z.boolean().default(false).describe('Show the photo in templates that have one'),
});

export const resumeBuilder = defineTool<typeof options, unknown, string>({
    id: RESUME_TOOL,
    description:
        'Write a resume or CV in one of 26 templates and get it as a PDF, a Word file or plain text.',
    input: 'none',
    output: 'text',
    options,
    run: (_input, given) => {
        const resume = readResume(given.resume);
        if (!isStarted(resume))
            throw new ToolError('Your resume is empty', 'Add your name or any detail first.');
        if (given.format === 'Word')
            return import('@/lib/resume/word').then(({ resumeWordText }) =>
                resumeWordText(resume, readLook(given)),
            );
        const order = orderOf(resume, templateOf(given.template).first ?? []);
        return resumeText(resume, order, given.dates);
    },
    summary: (_result, given) => {
        const resume = readResume(given.resume);
        return [
            countOf(resume.on.filter((id) => hasContent(resume, id)).length, 'section'),
            given.template,
        ];
    },
    downloads: ['PDF', 'Word', 'Text'],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'resume', slug: 'build' },
    examples: [
        {
            input: null,
            options: {
                resume: JSON.stringify({
                    contact: { name: 'Alex Morgan', email: 'alex@example.com' },
                    on: ['work'],
                    entries: {
                        work: [
                            {
                                id: 'a',
                                v: { org: 'Acme Studio' },
                                roles: [
                                    {
                                        id: 'b',
                                        v: {
                                            title: 'Designer',
                                            start: '2022-03',
                                            now: 'yes',
                                            points: 'Led the redesign',
                                        },
                                    },
                                ],
                            },
                        ],
                    },
                }),
            },
            result: 'Alex Morgan\nalex@example.com\n\nWORK EXPERIENCE\nDesigner · Acme Studio\nMar 2022 – Present\n• Led the redesign',
        },
    ],
});
