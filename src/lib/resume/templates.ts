import { type SectionId } from '@/lib/resume/model';

export const FONTS = [
    'Source Serif',
    'EB Garamond',
    'Merriweather',
    'Lora',
    'Crimson Pro',
    'Cormorant Garamond',
    'Liberation Serif',
    'Source Sans',
    'Inter',
    'Roboto',
    'Open Sans',
    'Montserrat',
    'IBM Plex Sans',
    'Liberation Sans',
] as const;

export type FontName = (typeof FONTS)[number];

export type Template = {
    detail: string;
    colors: [string, ...string[]];
    fonts: [FontName, FontName];
    head: 'left' | 'center' | 'strip' | 'tint' | 'band';
    name: 'plain' | 'caps' | 'small';
    heading: 'rule' | 'plain' | 'full' | 'color' | 'diamond' | 'center' | 'icon' | 'bar';
    entry: 'title' | 'org' | 'caps' | 'line' | 'stack' | 'time';
    skills: 'lines' | 'chips' | 'outline' | 'grid' | 'dark';
    bars?: boolean;
    dash?: boolean;
    icons?: boolean;
    photo?: boolean;
    academic?: boolean;
    first?: SectionId[];
    side?: { at: 'left' | 'right'; look: 'plain' | 'tint' | 'dark'; holds: SectionId[] };
    contactAside?: boolean;
};

const SIDE: SectionId[] = [
    'skills',
    'languages',
    'interests',
    'certificates',
    'affiliations',
    'awards',
];
const STUDENT: SectionId[] = ['summary', 'education', 'internships', 'projects', 'work'];
const SKILLED: SectionId[] = ['summary', 'skills', 'work', 'projects', 'education'];
const ACADEMIC: SectionId[] = [
    'summary',
    'education',
    'research',
    'publications',
    'teaching',
    'grants',
    'talks',
    'awards',
    'work',
];

export const TEMPLATES = {
    Professional: {
        detail: 'Ruled headings in a calm serif',
        colors: ['#1d2430', '#1f3a5f', '#7a1f2b', '#2f4f3a', '#3b3b3b'],
        fonts: ['Source Serif', 'Source Serif'],
        head: 'left',
        name: 'plain',
        heading: 'rule',
        entry: 'title',
        skills: 'lines',
    },
    Executive: {
        detail: 'Contact strip and skill chips',
        colors: ['#1f3a5f', '#1d2430', '#5b2333', '#2f4f3a', '#4a4a4a'],
        fonts: ['Open Sans', 'Open Sans'],
        head: 'strip',
        name: 'plain',
        heading: 'plain',
        entry: 'stack',
        skills: 'chips',
    },
    Minimal: {
        detail: 'Wide capitals and lots of air',
        colors: ['#222222', '#334155', '#4b5563', '#5b4636', '#1f4e4a'],
        fonts: ['Montserrat', 'Montserrat'],
        head: 'left',
        name: 'caps',
        heading: 'plain',
        entry: 'line',
        skills: 'lines',
    },
    Slate: {
        detail: 'Blue headings over a classic text',
        colors: ['#31517a', '#1d2430', '#2f4f3a', '#6b2737', '#475569'],
        fonts: ['Montserrat', 'EB Garamond'],
        head: 'left',
        name: 'plain',
        heading: 'color',
        entry: 'title',
        skills: 'lines',
        first: ['summary', 'education', 'work'],
    },
    Editorial: {
        detail: 'A tall serif name, like a magazine',
        colors: ['#6b4a35', '#1d2430', '#7a1f2b', '#31517a', '#3f4a3c'],
        fonts: ['Cormorant Garamond', 'EB Garamond'],
        head: 'left',
        name: 'plain',
        heading: 'plain',
        entry: 'caps',
        skills: 'lines',
    },
    Experienced: {
        detail: 'Centered, employers in capitals',
        colors: ['#111111', '#1f3a5f', '#4a4a4a', '#5b2333', '#2f4f3a'],
        fonts: ['Liberation Sans', 'Liberation Sans'],
        head: 'center',
        name: 'caps',
        heading: 'full',
        entry: 'caps',
        skills: 'lines',
    },
    Student: {
        detail: 'Education and projects first',
        colors: ['#1f3a5f', '#111111', '#0f5f59', '#6b2737', '#4a4a4a'],
        fonts: ['Liberation Sans', 'Liberation Sans'],
        head: 'left',
        name: 'plain',
        heading: 'rule',
        entry: 'title',
        skills: 'lines',
        first: STUDENT,
    },
    Campus: {
        detail: 'The college career office classic',
        colors: ['#111111', '#7a1f2b', '#1f3a5f', '#2f4f3a', '#4a4a4a'],
        fonts: ['Liberation Serif', 'Liberation Serif'],
        head: 'center',
        name: 'plain',
        heading: 'full',
        entry: 'org',
        skills: 'lines',
        first: STUDENT,
    },
    Scholar: {
        detail: 'Small capitals, education first',
        colors: ['#1d2430', '#7a1f2b', '#1f3a5f', '#2f4f3a', '#5b4636'],
        fonts: ['Liberation Serif', 'Liberation Serif'],
        head: 'center',
        name: 'small',
        heading: 'rule',
        entry: 'title',
        skills: 'lines',
        first: STUDENT,
    },
    Heritage: {
        detail: 'Small capitals and a keyword grid',
        colors: ['#2f4f3a', '#1d2430', '#7a1f2b', '#5b4636', '#31517a'],
        fonts: ['EB Garamond', 'EB Garamond'],
        head: 'center',
        name: 'small',
        heading: 'center',
        entry: 'org',
        skills: 'grid',
        first: ['summary', 'skills', 'work'],
    },
    Boardroom: {
        detail: 'Centered name and title for leaders',
        colors: ['#1d2430', '#5b2333', '#1f3a5f', '#5b4636', '#2f4f3a'],
        fonts: ['Crimson Pro', 'Crimson Pro'],
        head: 'center',
        name: 'caps',
        heading: 'center',
        entry: 'caps',
        skills: 'grid',
        first: ['summary', 'achievements', 'work'],
    },
    Lead: {
        detail: 'Role first in a clear blue',
        colors: ['#1d5fa8', '#0f5f59', '#6b2737', '#4338a0', '#334155'],
        fonts: ['Montserrat', 'Roboto'],
        head: 'left',
        name: 'plain',
        heading: 'color',
        entry: 'stack',
        skills: 'lines',
    },
    'Classic serif': {
        detail: 'Full rules and language bars',
        colors: ['#1d2430', '#5b4636', '#1f3a5f', '#7a1f2b', '#2f4f3a'],
        fonts: ['EB Garamond', 'EB Garamond'],
        head: 'left',
        name: 'plain',
        heading: 'full',
        entry: 'title',
        skills: 'lines',
        bars: true,
    },
    'Small capitals': {
        detail: 'Centered serif over a plain sans',
        colors: ['#5b2333', '#1d2430', '#31517a', '#2f4f3a', '#5b4636'],
        fonts: ['Lora', 'Open Sans'],
        head: 'center',
        name: 'small',
        heading: 'center',
        entry: 'title',
        skills: 'lines',
    },
    Diamond: {
        detail: 'Marked headings and outlined skills',
        colors: ['#0f5f59', '#1f3a5f', '#6b2737', '#4338a0', '#334155'],
        fonts: ['Inter', 'Inter'],
        head: 'left',
        name: 'plain',
        heading: 'diamond',
        entry: 'title',
        skills: 'outline',
    },
    Clean: {
        detail: 'Contact icons and color headings',
        colors: ['#1a6b8a', '#1d5fa8', '#2f6b3a', '#8a3b1a', '#334155'],
        fonts: ['Roboto', 'Roboto'],
        head: 'left',
        name: 'plain',
        heading: 'color',
        entry: 'title',
        skills: 'chips',
        dash: true,
        icons: true,
    },
    'Executive band': {
        detail: 'A soft band holds the contacts',
        colors: ['#4a5a6a', '#5b4636', '#2f4f3a', '#5b2333', '#1f3a5f'],
        fonts: ['Merriweather', 'Source Sans'],
        head: 'tint',
        name: 'plain',
        heading: 'rule',
        entry: 'org',
        skills: 'lines',
    },
    'Modern photo': {
        detail: 'Round photo, side column, timeline',
        colors: ['#1f5f7a', '#4338a0', '#0f5f59', '#8a3b1a', '#334155'],
        fonts: ['Montserrat', 'Open Sans'],
        head: 'left',
        name: 'plain',
        heading: 'color',
        entry: 'time',
        skills: 'lines',
        icons: true,
        photo: true,
        side: { at: 'left', look: 'plain', holds: SIDE },
        contactAside: true,
    },
    'Color header': {
        detail: 'Bold color header with a photo',
        colors: ['#24476b', '#0f5f59', '#6b2737', '#4338a0', '#2b2b2b'],
        fonts: ['Montserrat', 'Inter'],
        head: 'band',
        name: 'plain',
        heading: 'color',
        entry: 'title',
        skills: 'dark',
        bars: true,
        icons: true,
        photo: true,
    },
    'Skills sidebar': {
        detail: 'Dark sidebar, skills with proof first',
        colors: ['#1f2f3f', '#0f4a45', '#4a1f2b', '#2e2a5f', '#2b2b2b'],
        fonts: ['Inter', 'Inter'],
        head: 'left',
        name: 'plain',
        heading: 'plain',
        entry: 'title',
        skills: 'lines',
        icons: true,
        photo: true,
        first: SKILLED,
        side: {
            at: 'left',
            look: 'dark',
            holds: ['languages', 'certificates', 'interests', 'affiliations', 'awards'],
        },
        contactAside: true,
    },
    Hybrid: {
        detail: 'Icon headings and a tinted side panel',
        colors: ['#2f6b5a', '#1d5fa8', '#8a3b1a', '#4338a0', '#334155'],
        fonts: ['Open Sans', 'Open Sans'],
        head: 'left',
        name: 'plain',
        heading: 'icon',
        entry: 'title',
        skills: 'lines',
        side: { at: 'right', look: 'tint', holds: SIDE },
        contactAside: true,
        icons: true,
    },
    'Compact tech': {
        detail: 'Skills first, tight and technical',
        colors: ['#1a4f9c', '#111111', '#0f5f59', '#6b2737', '#4338a0'],
        fonts: ['IBM Plex Sans', 'IBM Plex Sans'],
        head: 'left',
        name: 'plain',
        heading: 'bar',
        entry: 'line',
        skills: 'lines',
        first: SKILLED,
    },
    'Plain CV': {
        detail: 'Easy for hiring software to read',
        colors: ['#1d2430', '#1f3a5f', '#4a4a4a', '#2f4f3a', '#7a1f2b'],
        fonts: ['Source Sans', 'Source Sans'],
        head: 'left',
        name: 'plain',
        heading: 'rule',
        entry: 'org',
        skills: 'lines',
        academic: true,
    },
    'Doctoral CV': {
        detail: 'Research, publications and teaching',
        colors: ['#1d2430', '#7a1f2b', '#1f3a5f', '#2f4f3a', '#5b4636'],
        fonts: ['Source Serif', 'Source Serif'],
        head: 'center',
        name: 'plain',
        heading: 'rule',
        entry: 'title',
        skills: 'lines',
        academic: true,
        first: ACADEMIC,
    },
    'Researcher CV': {
        detail: 'Color header with a photo',
        colors: ['#2f4f6f', '#2f4f3a', '#6b2737', '#5b4636', '#2b2b2b'],
        fonts: ['Merriweather', 'Source Sans'],
        head: 'band',
        name: 'plain',
        heading: 'rule',
        entry: 'title',
        skills: 'lines',
        photo: true,
        academic: true,
        first: ACADEMIC,
    },
    'Postdoctoral CV': {
        detail: 'Two columns under a wide header',
        colors: ['#4a3b6b', '#1f3a5f', '#2f4f3a', '#7a1f2b', '#1d2430'],
        fonts: ['Lora', 'Open Sans'],
        head: 'left',
        name: 'plain',
        heading: 'rule',
        entry: 'title',
        skills: 'lines',
        academic: true,
        first: ACADEMIC,
        side: { at: 'right', look: 'plain', holds: [...SIDE, 'grants', 'references'] },
    },
} satisfies Record<string, Template>;

export type TemplateName = keyof typeof TEMPLATES;

export const TEMPLATE_NAMES = Object.keys(TEMPLATES) as TemplateName[];

export const templateOf = (name: TemplateName): Template => TEMPLATES[name];

export const TEMPLATE_FILTERS: { label: string; fits: (template: Template) => boolean }[] = [
    { label: 'All', fits: () => true },
    { label: 'One column', fits: (template) => !template.side },
    { label: 'Two columns', fits: (template) => Boolean(template.side) },
    { label: 'With photo', fits: (template) => Boolean(template.photo) },
    { label: 'Academic CV', fits: (template) => Boolean(template.academic) },
];

export const thumbOf = (name: TemplateName) =>
    `/resume-templates/${name.toLowerCase().replace(/\s+/g, '-')}.webp`;

console.assert(TEMPLATE_NAMES.length === 26, 'the texts say 26 templates');
