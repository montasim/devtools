export type SocialPostKind = 'counter' | 'thread' | 'caption' | 'hashtags' | 'share';

export type SocialPostSetup = {
    kind: SocialPostKind;
    input: string;
    resultTitle: string;
    waiting: string;
    hint: string;
    work: string;
    guide: { steps: string[]; tip?: string };
};

const CAPTION_STEPS = [
    'Turn on Safe lines to put an invisible character on each blank line, so Instagram and LinkedIn keep them',
    'Trim lines removes spaces at the start and end of each line; Collapse spaces turns runs of spaces into one',
    'Move hashtags takes every hashtag out of the text and puts each one once at the end; Hashtag separator picks three dot lines, a blank line, or the last line',
    'Keep blank lines keeps runs of blank lines; off, each run becomes one',
    'Copy the result, or Download it as text',
];

export const SOCIAL_POST_TOOLS: Record<string, SocialPostSetup> = {
    'social-character-counter': {
        kind: 'counter',
        input: 'Post',
        resultTitle: 'Platforms',
        waiting: 'The count for each platform will appear here',
        hint: 'Write or paste your post',
        work: 'Counting',
        guide: {
            steps: [
                'Write or paste the post in Post',
                'Each card shows how the platform counts it, the limit, and what is left or how much is over',
                'X counts every link as 23, and emoji and Chinese, Japanese or Korean characters as 2',
                'Mastodon counts links as 23; Bluesky counts what you see as one character, such as an emoji with a skin tone',
                'SMS says how many messages it takes: 160 characters in one, or 70 when it has emoji or letters outside the GSM alphabet',
            ],
            tip: 'red cards are over the limit and say by how much.',
        },
    },
    'thread-splitter': {
        kind: 'thread',
        input: 'Text',
        resultTitle: 'Posts',
        waiting: 'The posts will preview here',
        hint: 'Write or paste the text to split',
        work: 'Splitting',
        guide: {
            steps: [
                'Write or paste the long text in Text',
                'Pick the Platform: X, Threads, Bluesky, Mastodon or SMS, each with its own limit and way of counting',
                'Pick Numbering: 1/3 at the end of each post, (1/3), or none',
                'Posts break between sentences; a sentence longer than a post breaks between words',
                'Copy all the posts, or Download them as text with a blank line between posts',
            ],
            tip: 'each card shows its count against the limit, counted the way the platform counts.',
        },
    },
    'caption-formatter': {
        kind: 'caption',
        input: 'Caption',
        resultTitle: 'Preview',
        waiting: 'The formatted caption will appear here',
        hint: 'Write or paste your caption',
        work: 'Formatting',
        guide: {
            steps: ['Write or paste the caption in Caption', ...CAPTION_STEPS],
            tip: 'the status bar says when the caption is over Instagram’s 2,200 characters or 30 hashtags.',
        },
    },
    'line-break-formatter': {
        kind: 'caption',
        input: 'Text',
        resultTitle: 'Preview',
        waiting: 'The text with safe line breaks will appear here',
        hint: 'Write or paste your text',
        work: 'Formatting',
        guide: {
            steps: ['Write or paste the text in Text', ...CAPTION_STEPS],
            tip: 'the blank lines look empty but hold an invisible character, which counts towards the limit.',
        },
    },
    'hashtag-formatter': {
        kind: 'hashtags',
        input: 'Topics',
        resultTitle: 'Hashtags',
        waiting: 'The hashtags will appear here',
        hint: 'Type topics, separated by commas or new lines',
        work: 'Building the hashtags',
        guide: {
            steps: [
                'Type topics in Topics, separated by commas or new lines; a # in front is fine',
                'Pick the Hashtag case: camel (#WebDev), lower (#webdev) or typed (as you wrote it)',
                'Set Maximum: topics after it are left out',
                'Turn on Sort for A to Z',
                'Copy the line of hashtags, or Download it',
            ],
            tip: 'duplicates are removed whatever their case, and numbers alone are skipped because they don’t work as hashtags.',
        },
    },
    'share-text': {
        kind: 'share',
        input: 'Text',
        resultTitle: 'Share link',
        waiting: 'Create a link to the text here',
        hint: 'Paste the text to share',
        work: 'Checking the text',
        guide: {
            steps: [
                'Paste the text in Text',
                'Give it a Title, and pick the Format it is shown in, or keep auto to detect it',
                'Pick when the link stops working in Expiry',
                'Type a password in Require a password to make people type it before they see the text',
                'Select Create link: the link is copied, and Stop link ends it at any time',
            ],
            tip: 'the text is stored on the DevTools server until the link expires or is stopped. The password is never kept in this browser or in Library.',
        },
    },
};
