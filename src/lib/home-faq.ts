import {
    AiBrain01Icon,
    AnalyticsUpIcon,
    CodeIcon,
    Folder01Icon,
    GiftIcon,
    GithubIcon,
    GridViewIcon,
    Image01Icon,
    LaptopIcon,
    MoneyBag02Icon,
    Pdf01Icon,
    Shield01Icon,
    Table01Icon,
    TextFontIcon,
} from '@hugeicons/core-free-icons';
import type { IconSvgElement } from '@hugeicons/react';

import { ART_HUES } from '@/lib/tool-art';
import { GROUPS, TOOL_TOTAL } from '@/lib/catalog';

type HomeQuestion = {
    question: string;
    answer: string;
    icon: IconSvgElement;
    hue: string;
    scene?: string;
    glyphs?: { icon: IconSvgElement; hue: string }[];
};

export const HOME_FAQ: HomeQuestion[] = [
    {
        question: 'Are my files uploaded?',
        answer: 'No. Tools that open a file read and write it in your browser, and the result is saved straight to your device. Our server is used only when a feature needs it, such as a share link, a short link, the API or a network lookup, and it receives only what you give that feature.',
        icon: Shield01Icon,
        scene: 'privacy-files',
        hue: ART_HUES.green,
    },
    {
        question: 'What is DevTools?',
        answer: `One site with ${TOOL_TOTAL} tools in ${GROUPS.length} groups: images, PDFs, data, code, text, media, business papers and more. There’s nothing to install; open a tool and start.`,
        icon: GridViewIcon,
        glyphs: [
            { icon: Image01Icon, hue: ART_HUES.pink },
            { icon: Pdf01Icon, hue: ART_HUES.red },
            { icon: Table01Icon, hue: ART_HUES.teal },
            { icon: CodeIcon, hue: ART_HUES.blue },
            { icon: TextFontIcon, hue: ART_HUES.violet },
        ],
        hue: ART_HUES.blue,
    },
    {
        question: 'Is it free?',
        answer: 'Yes. There is no paid plan, and the tools work without an account. Only an API key asks for your name and email. If DevTools helps you, you can support it from the link below.',
        icon: MoneyBag02Icon,
        glyphs: [{ icon: GiftIcon, hue: ART_HUES.amber }],
        hue: ART_HUES.amber,
    },
    {
        question: 'Do the AI tools send my files away?',
        answer: 'The on-device AI tools, such as background removal and speech to text, download a model once and then run it in your browser. Your files and text aren’t sent with that download.',
        icon: AiBrain01Icon,
        glyphs: [
            { icon: AiBrain01Icon, hue: ART_HUES.violet },
            { icon: LaptopIcon, hue: ART_HUES.slate },
        ],
        hue: ART_HUES.violet,
    },
    {
        question: 'Where is my saved work?',
        answer: 'In this browser, under Library. Clearing this site’s data in your browser removes it, so download anything you want to keep.',
        icon: Folder01Icon,
        scene: 'save-files',
        hue: ART_HUES.teal,
    },
    {
        question: 'What do you count?',
        answer: 'How many times each tool is opened per day, as a total. No cookie, IP address or name is stored with it. If Do Not Track or Global Privacy Control is on in your browser, your visits aren’t counted.',
        icon: AnalyticsUpIcon,
        glyphs: [{ icon: AnalyticsUpIcon, hue: ART_HUES.orange }],
        hue: ART_HUES.orange,
    },
    {
        question: 'Who makes DevTools?',
        answer: 'Montasim. The source code is public on GitHub, where you can read how each tool works, and the contact link below reaches the maintainer.',
        icon: CodeIcon,
        glyphs: [
            { icon: CodeIcon, hue: ART_HUES.indigo },
            { icon: GithubIcon, hue: ART_HUES.slate },
        ],
        hue: ART_HUES.indigo,
    },
];
