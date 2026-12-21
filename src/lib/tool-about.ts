import ABOUT from '@/data/tool-about.json';

export type ToolAboutText = {
    title: string;
    lead: string;
    stages: [string, string][];
    facts: [string, string, string][];
    faq: [string, string, string][];
};

const ABOUTS = ABOUT as unknown as Record<string, ToolAboutText>;

export const toolAboutFor = (toolId: string): ToolAboutText | undefined => ABOUTS[toolId];

console.assert(
    Object.values(ABOUTS).every(
        (about) =>
            about.title &&
            about.lead &&
            about.stages.length === 4 &&
            about.facts.every((row) => row.length === 3) &&
            about.faq.every((row) => row.length === 3),
    ),
    'every tool page text has a title, a lead, four stages, facts and questions with icons',
);
