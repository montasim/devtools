import {
    SOCIAL_TASK_IDS,
    SOCIAL_SPECS,
    isSocialImage,
    requiresPhoto,
    socialSlug,
    type SocialImageSlug,
    type SocialTextSlug,
} from '@/features/social/specs';
import { UTM_FIELDS } from '@/features/social/text';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import type { Guide } from '../guides';

const setting = (name: string, about: string) => ({ name, about });
const captionSettings = [
    setting(
        'Keep blank lines (Instagram-safe)',
        'Use a blank Braille character to preserve spacing when pasted.',
    ),
    setting('Trim lines', 'Remove surrounding whitespace from each line.'),
    setting('Collapse extra spaces', 'Replace runs of spaces and tabs with a single space.'),
    setting(
        'Move hashtags to the end',
        'Collect and deduplicate hashtags at the end of the caption.',
    ),
    setting(
        'Hashtag separator',
        'Separate the caption and tags with dots, a blank line, or a line break.',
    ),
];
const textSettings: Record<SocialTextSlug, Guide['settings']> = {
    'character-counter': [],
    caption: captionSettings,
    'line-breaks': captionSettings,
    hashtags: [
        setting('Case', 'Choose CamelCase, lowercase, or preserve the typed case.'),
        setting('Maximum', 'Limit how many unique hashtags appear.'),
        setting('Sort A–Z', 'Sort the unique hashtags alphabetically.'),
    ],
    thread: [
        setting(
            'Platform',
            'Choose the per-post counting rules. SMS can fit fewer characters when it uses Unicode.',
        ),
        setting('Numbering', 'Add a suffix to each post or leave posts unnumbered.'),
    ],
    'url-cleaner': [
        setting(
            'Remove all parameters',
            'Drop the entire query instead of keeping parameters that are not recognized trackers.',
        ),
        setting('Remove fragment', 'Remove the portion of the URL starting with #.'),
    ],
    utm: UTM_FIELDS.map(({ key, label }) => setting(label, 'Sets utm_' + key + ' on the link.')),
};

function imageGuide(slug: SocialImageSlug): Guide {
    const banner = slug === 'youtube-banner';
    const crop = slug !== 'meme' && slug !== 'caption-image';
    const artwork = !requiresPhoto(slug);
    return {
        intro: SOCIAL_SPECS[slug].description + '.',
        steps: banner
            ? [
                  {
                      target: 'social-image-text',
                      title: 'Write your banner text',
                      body: 'Add a headline, subtitle, or badge under Text on the right, with its font and size, and keep important content inside the dashed safe area in the live preview.',
                  },
                  {
                      target: 'social-fit',
                      title: 'Customize the background',
                      body: 'Open Background to change the fill or gradient. Use Add photo in the toolbar or drop a photo into the editor, then adjust its fit and position in Background.',
                  },
                  {
                      target: 'social-image-export',
                      title: 'Export your banner',
                      body: 'Copy as PNG or download a full-size PNG, JPEG, or WebP from the Preview toolbar.',
                  },
              ]
            : [
                  {
                      target: 'social-photo',
                      title: 'Choose a photo',
                      body: artwork
                          ? 'Start from the live preview. Choose Add photo to import a photo, or use the background and text controls below the preview.'
                          : 'Choose Add photo in the toolbar or drop a photo into the workspace.',
                  },
                  {
                      target: crop ? 'social-fit' : 'social-image-text',
                      title: 'Adjust the preview',
                      body: crop
                          ? artwork
                              ? 'Change the fill or adjust the photo under Background on the right, style your text under Text, and use Show safe areas in the bar at the top where available.'
                              : 'Adjust the fit, position or crop under Image settings on the right. Check the preview as you go.'
                          : 'Enter your caption or meme text under Text on the right, with its size, font and alignment.',
                  },
                  {
                      target: 'social-image-export',
                      title: 'Export your image',
                      body: 'Copy as PNG or download a full-size PNG, JPEG or WebP from the right of the bar at the top. The status bar shows the size.',
                  },
              ],
        settings: [
            ...(['image-maker', 'image-resizer'].includes(slug)
                ? [
                      setting(
                          'Size preset',
                          'Choose the dimensions for a social platform or link preview.',
                      ),
                  ]
                : []),
            ...(crop
                ? [
                      setting(
                          'Fit',
                          'Cover crops to fill the frame. Contain fits the whole photo. Stretch fills both dimensions.',
                      ),
                      setting(
                          'Background / Fill',
                          'Choose a solid, gradient or blurred-photo background and set its fill color.',
                      ),
                      setting(
                          'Gradient end / Angle',
                          'Set the second color and direction of a gradient background.',
                      ),
                      setting(
                          'Zoom (%) / Horizontal (%) / Vertical (%)',
                          'Scale the photo and position it inside the frame.',
                      ),
                  ]
                : []),
            ...(artwork
                ? [
                      setting('Photo dim (%)', 'Darken the photo under your text.'),
                      setting('Headline / Subtitle / Badge', 'Add any of the three text elements.'),
                  ]
                : []),
            ...(slug === 'meme'
                ? [
                      setting(
                          'Top text / Bottom text / Uppercase',
                          'Set the outlined text and choose whether to capitalize it.',
                      ),
                  ]
                : []),
            ...(slug === 'caption-image'
                ? [
                      setting(
                          'Caption / Caption position / Caption fill',
                          'Enter a caption and choose the edge and color of its band.',
                      ),
                  ]
                : []),
            ...(slug !== 'image-resizer'
                ? [
                      setting(
                          'Remove background / Restore background',
                          'Cut the subject out of the photo so the Background shows behind it. The first time, it downloads a 7 MB model that runs on this device. Restore background brings the original photo back.',
                      ),
                  ]
                : []),
            ...(slug === 'profile-picture'
                ? [
                      setting(
                          'Round crop',
                          'Mask the image to a circle. PNG and WebP preserve transparent corners.',
                      ),
                  ]
                : []),
            ...(crop && slug !== 'profile-picture'
                ? [
                      setting(
                          'Show safe areas',
                          'Display available crop and avatar overlap guides in the preview.',
                      ),
                  ]
                : []),
            ...(artwork || !crop
                ? [
                      setting(
                          'Font / Alignment / Text size (%) / Text color',
                          'Adjust the style and placement of your text.',
                      ),
                  ]
                : []),
            ...(artwork
                ? [
                      setting(
                          'Text position',
                          'Place the text group at the top, center, or bottom of the image.',
                      ),
                  ]
                : []),
        ],
        tips: ['Photos stay on this device. Safe area guides are excluded from downloads.'],
    };
}

export const tools: Partial<Record<ToolId, Guide>> = {};
export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    SOCIAL_TASK_IDS.map((id) => {
        const slug = socialSlug(id);
        if (isSocialImage(slug)) return [id, imageGuide(slug)];
        const utm = slug === 'utm';
        return [
            id,
            {
                intro: SOCIAL_SPECS[slug].description + '.',
                steps: [
                    {
                        ...(utm && { target: 'social-campaign' }),
                        title: utm ? 'Enter campaign details' : 'Add your input',
                        body: utm
                            ? 'Enter the website URL, source, medium and campaign. Open Optional campaign fields to add an ID, term or content.'
                            : 'Type or paste your input to see the result update.',
                    },
                    {
                        title: 'Use the result',
                        body:
                            slug === 'thread'
                                ? 'Copy posts individually or copy the whole thread. You can download the full result as text.'
                                : 'Copy or download the result, or save and share it from the task bar.',
                    },
                ],
                settings: textSettings[slug],
                tips:
                    slug === 'character-counter'
                        ? [
                              'Check the final text in your platform’s composer. Limits and counting rules can vary.',
                          ]
                        : slug === 'url-cleaner'
                          ? [
                                'The tool parses the URL locally without opening it. Check that the cleaned link still works as intended.',
                            ]
                          : [],
            } satisfies Guide,
        ];
    }),
);
