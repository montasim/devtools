import {
    DEVELOPER_SPECS,
    developerTask,
    fieldsFor,
    isReference,
    isRequestSnippet,
} from '@/features/developer/specs';
import type { TaskId, ToolId } from '@/features/json/tasks/registry';
import type { Guide } from '../guides';

const help: Record<string, string> = {
    direction: 'Choose Encode for plain text or Decode for the displayed notation.',
    pattern: 'Enter a JavaScript regular expression without the enclosing slashes.',
    flags: 'Enter flags such as i for case insensitivity or u for Unicode matching.',
    group: 'Use 0 for the complete match or enter a numbered or named capture group.',
    method: 'Choose the HTTP method for the generated snippet.',
    headers: 'Enter one header per line in Name: value form.',
    body: 'Enter the optional body text. For commit messages, this becomes the message body after the subject.',
    type: 'Choose how to represent values, or enter a commit type such as feat or fix in Conventional Commit Builder.',
    scope: 'Enter an optional component or area for the commit.',
    breaking: 'Describe the incompatibility to add a breaking-change marker and trailer.',
    footer: 'Enter optional trailers such as issue references.',
    ref: 'Enter the full branch or tag when it contains a slash and cannot be inferred from the path.',
    source: 'Choose the input representation before pasting your data.',
    dialect: 'Choose the database that will execute the SQL.',
    table: 'Enter the target table name. The generator quotes the identifier.',
    create: 'Include a CREATE TABLE statement with inferred column types.',
    batch: 'Set how many rows each INSERT statement contains.',
    unique: 'Remove repeated values while keeping their first occurrence.',
    count: 'Choose how many objects the generator returns.',
    seed: 'Use the same seed and schema to reproduce a dataset.',
    prefix: 'Choose the prefix length of each child network.',
};
export const tools: Partial<Record<ToolId, Guide>> = {};
export const tasks: Partial<Record<TaskId, Guide>> = Object.fromEntries(
    DEVELOPER_SPECS.map(([, slug, , intro]) => {
        const reference = isReference(slug);
        const fields = fieldsFor(slug);
        const tour = fields.length > 1;
        const guide: Guide = {
            intro,
            steps: [
                {
                    title: reference
                        ? 'Filter the reference'
                        : slug === 'browser'
                          ? 'Read the browser details'
                          : slug === 'keyboard'
                            ? 'Press a key'
                            : 'Enter input',
                    body: reference
                        ? 'Search by name, category or related text. Use Copy beside a result to copy its value.'
                        : slug === 'browser'
                          ? 'Review what this browser reports. Resize the window to update the viewport.'
                          : slug === 'keyboard'
                            ? 'Focus the key capture field and press a key. Tab moves focus to the next control.'
                            : isRequestSnippet(slug)
                              ? 'Enter an HTTP or HTTPS URL. This tool generates code locally.'
                              : slug === 'conventional-commit'
                                ? 'Enter the commit subject, then add the type, scope and optional details.'
                                : 'Paste input into the editor or import a local text file.',
                    target: tour ? 'developer-input' : undefined,
                },
                ...(fields.length
                    ? [
                          {
                              title: 'Adjust the settings',
                              body:
                                  isRequestSnippet(slug) || slug === 'conventional-commit'
                                      ? 'Fill in the fields that make up the request or commit message.'
                                      : 'Adjust the options in Result to update the output.',
                              target: tour ? 'developer-settings' : undefined,
                          },
                      ]
                    : []),
                {
                    title: 'Use the result',
                    body: 'Copy the result or choose Download to save the displayed output.',
                    target: tour ? 'developer-result' : undefined,
                },
            ],
            settings: fields.map((field) => ({ name: field.label, about: help[field.key] })),
            tips:
                slug === 'mock-json'
                    ? [
                          'Supports common JSON Schema types, local references, enum, examples and basic size bounds. Provide examples for regular-expression patterns.',
                      ]
                    : isRequestSnippet(slug)
                      ? [
                            'The generated snippets are kept out of Library and Share because headers or bodies can contain credentials.',
                        ]
                      : slug === 'patterns'
                        ? [
                              'Pattern presets match common formats. Check rules specific to your application separately.',
                          ]
                        : [],
        };
        return [developerTask(slug), guide];
    }),
);
