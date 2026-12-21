import ABOUT from '@/data/tool-about.json';

export type ToolAboutText = {
    title: string;
    lead: string;
    facts: [string, string][];
    faq: [string, string][];
};

const ABOUTS = ABOUT as unknown as Record<string, ToolAboutText>;

export const toolAboutFor = (toolId: string): ToolAboutText | undefined => ABOUTS[toolId];

console.assert(
    Object.values(ABOUTS).every(
        (about) =>
            about.title &&
            about.lead &&
            about.facts.every((pair) => pair.length === 2) &&
            about.faq.every((pair) => pair.length === 2),
    ),
    'every tool page text has a title, a lead, facts and questions',
);
