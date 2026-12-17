import type { ToolStates } from '@/components/shell/tool-workspace';
import type { HistorySeed } from '@/lib/tool-history';
import type { SocialPostKind } from '@/lib/social-post';

export type SocialPostTool = {
    kind: SocialPostKind;
    input: string;
    write: string;
    preview: string;
    history: HistorySeed[];
    states: Omit<ToolStates, 'empty'>;
};

export const SOCIAL_POST_TOOLS: Record<string, SocialPostTool> = {
    'thread-splitter': {
        kind: 'thread',
        input: 'We rebuilt every tool page this month. Here’s what changed and why it matters for you. Settings no longer push the image off the screen. Tools sit on the left, the result fills the rest, and every page works on a phone. The task bar holds Save, Share and Download in the same place on every tool. Results update as you type, so there is no Run button to look for. Try it and tell us what you think.',
        write: 'Write or paste your post',
        preview: 'The posts will preview here',
        history: [
            { label: 'Paste the draft', kind: 'open', minutesAgo: 17 },
            { label: 'Split for X', kind: 'setting', minutesAgo: 15 },
            { label: 'Number the posts', kind: 'setting', minutesAgo: 14 },
        ],
        states: {
            work: {
                title: 'Splitting',
                steps: [{ label: 'Split into posts', seconds: 1, total: 7, unit: 'sentences' }],
            },
            error: {
                title: 'A sentence is too long',
                detail: 'Sentence 4 has 312 characters, more than one post holds. It will be cut between words.',
                action: 'Split it there',
            },
            warning: {
                title: 'Links count as 23',
                detail: 'Links count as 23 characters on X, whatever their length.',
            },
        },
    },
    'social-character-counter': {
        kind: 'counter',
        input: 'Our spring workshop is open for sign-ups 🌱 Three evenings, small groups, all levels welcome. Details and tickets: https://northwind.io/workshops/spring-2027',
        write: 'Write or paste your post',
        preview: 'The count for each platform will appear here',
        history: [
            { label: 'Paste the post', kind: 'open', minutesAgo: 9 },
            { label: 'Shorten the intro', kind: 'edit', minutesAgo: 4 },
        ],
        states: {
            work: {
                title: 'Counting',
                steps: [{ label: 'Count characters', seconds: 0.5 }],
            },
            error: {
                title: 'Too long for every platform',
                detail: 'The post has 3,420 characters; the longest limit here is 500.',
                action: 'Shorten it',
            },
            warning: {
                title: 'Emoji count as one character',
                detail: 'Some platforms count an emoji as two. The total may be a little higher there.',
            },
        },
    },
    'caption-formatter': {
        kind: 'caption',
        input: 'Big news from the studio!   Our new menu is live today.  \n\n\n\n  Come by from 11 am and try the spring bowls. #food #newmenu\n#vienna',
        write: 'Write or paste your caption',
        preview: 'The formatted caption will appear here',
        history: [
            { label: 'Paste the caption', kind: 'open', minutesAgo: 26 },
            { label: 'Move hashtags to the end', kind: 'setting', minutesAgo: 24 },
        ],
        states: {
            work: {
                title: 'Formatting',
                steps: [{ label: 'Format the caption', seconds: 0.5 }],
            },
            error: {
                title: 'Caption too long',
                detail: 'Instagram captions hold 2,200 characters; this one has 2,481.',
                action: 'Shorten it',
            },
            warning: {
                title: 'More than 30 hashtags',
                detail: 'Instagram ignores captions with more than 30 hashtags.',
            },
        },
    },
    'line-break-formatter': {
        kind: 'caption',
        input: 'Three things we learned this year:\n\n\n1. Ship small.  \n\n  2. Ask early.\n\n3.   Write it down.   #lessons\n\n\nWhich one would you add?',
        write: 'Write or paste your text',
        preview: 'The text with safe line breaks will appear here',
        history: [
            { label: 'Paste the text', kind: 'open', minutesAgo: 14 },
            { label: 'Make blank lines safe', kind: 'setting', minutesAgo: 12 },
        ],
        states: {
            work: {
                title: 'Formatting',
                steps: [{ label: 'Fix the line breaks', seconds: 0.5 }],
            },
            error: {
                title: 'No line breaks to fix',
                detail: 'The text is one paragraph; there are no blank lines to keep.',
                action: 'Add a line break',
            },
            warning: {
                title: 'Safe lines use a blank character',
                detail: 'Each kept blank line holds an invisible character, so it counts towards the limit.',
            },
        },
    },
    'hashtag-formatter': {
        kind: 'hashtags',
        input: 'tool pages, Design System, web dev, #DevTools, design system, product update',
        write: 'Type topics, separated by commas or lines',
        preview: 'The hashtags will appear here',
        history: [
            { label: 'Type the topics', kind: 'open', minutesAgo: 11 },
            { label: 'Camel case', kind: 'setting', minutesAgo: 10 },
        ],
        states: {
            work: {
                title: 'Formatting',
                steps: [{ label: 'Build the hashtags', seconds: 0.5 }],
            },
            error: {
                title: 'No topics found',
                detail: 'Type words or phrases, separated by commas or new lines.',
                action: 'Add a topic',
            },
            warning: {
                title: 'Hashtags left out',
                detail: 'There are more topics than the maximum; the last ones are left out.',
            },
        },
    },
    'share-text': {
        kind: 'share',
        input: '{\n  "release": "2.4.0",\n  "date": "2026-12-16",\n  "changes": ["Faster search", "New share links"]\n}',
        write: 'Paste the text to share',
        preview: 'The share link will appear here',
        history: [
            { label: 'Paste the text', kind: 'open', minutesAgo: 7 },
            { label: 'Expire in 1 day', kind: 'setting', minutesAgo: 6 },
            { label: 'Create the link', kind: 'run', minutesAgo: 5 },
        ],
        states: {
            work: {
                title: 'Creating the link',
                steps: [
                    { label: 'Encrypt the text', seconds: 0.5 },
                    { label: 'Upload', seconds: 1 },
                ],
            },
            error: {
                title: 'Couldn’t create the link',
                detail: 'The share service didn’t answer. The text is still here; try again.',
                action: 'Try again',
            },
            warning: {
                title: 'Anyone with the link can read it',
                detail: 'Add a password if the text is private.',
            },
        },
    },
};
