import { DESIGN_TASK_IDS, DESIGN_SPECS, designSlug, type Field } from '@/features/design/specs';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import type { Guide } from '../guides';

function setting(field: Field) {
    if (field.kind === 'number') return 'Set a value from ' + field.min + ' to ' + field.max + '.';
    if (field.kind === 'choice') return 'Choose ' + field.choices.join(', ') + '.';
    if (field.kind === 'color') return 'Enter a color value or use the browser color picker.';
    if (field.kind === 'multiline') return 'Paste or type the source in the editor.';
    return 'Enter the text used for ' + field.label.toLowerCase() + '.';
}

export const tools: Partial<Record<ToolId, Guide>> = {
    design: {
        intro: 'Generate CSS, compare colors and build graphical assets.',
        steps: [
            {
                title: 'Choose a task',
                body: 'Use the toolbar or More to find effects, color and type, backgrounds, dimensions and image tools.',
            },
            {
                title: 'Set up the result',
                body: 'Change the fields under Settings on the right. The preview and its code update as you type; the status bar says when it is ready.',
            },
            {
                title: 'Use the output',
                body: 'Copy the result, download a file, or save a snapshot in Library when available.',
            },
        ],
        settings: [],
        tips: ['File-based tasks process files in your browser.'],
    },
};

export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    DESIGN_TASK_IDS.map((id) => {
        const slug = designSlug(id);
        const { label, description, local, fields } = DESIGN_SPECS[slug];
        return [
            id,
            {
                intro: description + '.',
                steps: [
                    ...(local
                        ? [
                              {
                                  title: 'Choose your input',
                                  body:
                                      local === 'images'
                                          ? 'Choose images together, or drop them into the result pane.'
                                          : local === 'svg'
                                            ? 'Paste SVG markup or use Import in the source header to open a local SVG.'
                                            : 'Use Import file to open a local ' +
                                              (local === 'font' ? 'font' : 'image') +
                                              '.',
                              },
                          ]
                        : []),
                    {
                        title: 'Adjust the settings',
                        body: 'Every setting is under Settings on the right; on a phone, open the Settings sheet at the bottom. Swap colors, Randomize colors, Import file, Copy and Download sit in the bar at the top.',
                    },
                    {
                        title: 'Review the result',
                        body:
                            slug === 'font-preview'
                                ? 'Read the type specimen rendered in the selected font.'
                                : 'Use the result preview, Copy or Download in the result header.',
                    },
                ],
                settings: [
                    ...fields.map((field) => ({ name: field.label, about: setting(field) })),
                    ...(fields.some((field) => field.key === 'layers')
                        ? [
                              {
                                  name: 'Layers (inspector)',
                                  about: 'Lists each generated layer with its CSS. Add layer adds one; × on the last layer removes it. Every layer follows the same settings, each a step deeper.',
                              },
                              {
                                  name: 'Preview background',
                                  about: 'The sun and moon at the right of the bar show the preview on a light or dark stage; the code doesn’t change.',
                              },
                              {
                                  name: 'CSS · Tailwind · SwiftUI',
                                  about: 'Under the preview: the shadow as CSS, a Tailwind arbitrary-value class, or SwiftUI .shadow modifiers (SwiftUI has no inset or spread; those are left out). Copy copies the one shown.',
                              },
                              ...(slug === 'shadow'
                                  ? [
                                        {
                                            name: 'Presets',
                                            about: 'Soft, Lifted, Sharp, Inner and Glow in the bar set the settings for that look; the one in use is marked.',
                                        },
                                    ]
                                  : []),
                          ]
                        : []),
                ],
                tips: [
                    slug === 'svg-inspector'
                        ? 'The report flags common features to review before embedding an SVG.'
                        : label + ' updates on your device as you change the settings.',
                ],
            } satisfies Guide,
        ];
    }),
);
