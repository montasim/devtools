import { z } from 'zod';

import { FORM_FORMATS, formCode } from '@/lib/form-export';
import {
    FIELD_LIMIT,
    FIELD_TYPES,
    FORM_TOOL,
    formFieldSchema,
    formProblem,
    hasAnswer,
    withIds,
} from '@/lib/form-fields';
import { countOf } from '@/lib/text-tools';
import { defineTool, ToolError } from '@/tools/define';

const options = z.object({
    title: z.string().max(200).default('').describe('The heading above the form'),
    fields: z
        .array(formFieldSchema)
        .max(FIELD_LIMIT)
        .default([])
        .describe(
            `The fields in order. Each has a type (${FIELD_TYPES.join(', ')}) and a label, and can have name, hint, placeholder, required, min, max and options (the choices)`,
        ),
    submit: z.string().max(60).default('Submit').describe('The text on the button'),
    action: z
        .string()
        .max(2000)
        .default('')
        .describe('The address or path the HTML form sends its answers to'),
    format: z.enum(FORM_FORMATS).default('HTML').describe('The code to write'),
});

export const formBuilder = defineTool<typeof options, unknown, string>({
    id: FORM_TOOL,
    description:
        'Build a web form from a list of fields, as an HTML page, a React component checked with Zod, or a JSON Schema.',
    input: 'none',
    output: 'text',
    options,
    run: (_input, given) => {
        const form = { ...given, fields: withIds(given.fields) };
        const problem = formProblem(form);
        if (problem) throw new ToolError(problem.title, problem.detail);
        return formCode(form, given.format);
    },
    summary: (_result, { fields }) => {
        const answers = fields.filter(hasAnswer);
        return [
            countOf(answers.length, 'field'),
            `${answers.filter((field) => field.required).length} required`,
        ];
    },
    downloads: [...FORM_FORMATS],
    emailText: (result) => result,
    effects: 'none',
    runsIn: 'page',
    api: { group: 'form-builder', slug: 'build' },
    examples: [
        {
            input: null,
            options: {
                title: 'Contact',
                format: 'JSON Schema',
                fields: [
                    formFieldSchema.parse({ type: 'text', label: 'Full name', required: true }),
                    formFieldSchema.parse({ type: 'email', label: 'Email', required: true }),
                    formFieldSchema.parse({
                        type: 'dropdown',
                        label: 'Topic',
                        options: ['Sales', 'Support'],
                    }),
                ],
            },
            result: `{
  "$schema": "https://json-schema.org/draft/2020-12/schema",
  "title": "Contact",
  "type": "object",
  "properties": {
    "full_name": {
      "title": "Full name",
      "type": "string",
      "minLength": 1
    },
    "email": {
      "title": "Email",
      "type": "string",
      "format": "email"
    },
    "topic": {
      "title": "Topic",
      "type": "string",
      "enum": [
        "Sales",
        "Support"
      ]
    }
  },
  "required": [
    "full_name",
    "email"
  ],
  "additionalProperties": false
}`,
        },
    ],
});
