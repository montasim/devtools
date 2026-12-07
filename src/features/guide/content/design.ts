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
                body: 'Change the visible fields or open More settings to reach the rest.',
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
                        body: 'Use the controls in the result header. Open More settings when the rest of the controls are available there.',
                    },
                    {
                        title: 'Review the result',
                        body:
                            slug === 'font-preview'
                                ? 'Read the type specimen rendered in the selected font.'
                                : 'Use the result preview, Copy or Download in the result header.',
                    },
                ],
                settings: fields.map((field) => ({ name: field.label, about: setting(field) })),
                tips: [
                    slug === 'svg-inspector'
                        ? 'The report flags common features to review before embedding an SVG.'
                        : label + ' updates on your device as you change the settings.',
                ],
            } satisfies Guide,
        ];
    }),
);
