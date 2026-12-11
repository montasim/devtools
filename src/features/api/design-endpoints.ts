import { z } from 'zod';

import { runDesign } from '@/features/design/engine';
import { DESIGN_SLUGS, DESIGN_SPECS, type DesignTaskId, type Field } from '@/features/design/specs';
import type { Endpoint } from './endpoint';

function fieldSchema(field: Field) {
    if (field.kind === 'number') {
        const number = z.number().min(field.min).max(field.max);
        return (field.step === 1 ? number.int() : number).default(field.initial);
    }
    if (field.kind === 'choice') return z.enum(field.choices).default(field.initial);
    return z
        .string()
        .max(field.max ?? 100)
        .default(field.initial);
}

const svgExample =
    '<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16"><circle cx="8" cy="8" r="8"/></svg>';

export const DESIGN_ENDPOINTS: Endpoint[] = DESIGN_SLUGS.flatMap((slug) => {
    const spec = DESIGN_SPECS[slug];
    if (spec.local && !spec.hasApi) return [];
    const source = spec.fields.find((field) => field.kind === 'multiline');
    const options = z.strictObject(
        Object.fromEntries(
            spec.fields
                .filter((field) => field !== source)
                .map((field) => [field.key, fieldSchema(field).describe(field.label)]),
        ),
    );
    const exampleInput = slug === 'svg-inspector' ? svgExample : String(source?.initial ?? '');
    const example = runDesign(slug, source ? { [source.key]: exampleInput } : {});
    return [
        {
            slug,
            task: ('design-' + slug) as DesignTaskId,
            summary: spec.label,
            description: spec.description + '.',
            input: source ? 'text' : 'none',
            ...(source && {
                inputAbout: source.label,
                maxInput:
                    source.kind === 'number' || source.kind === 'choice' ? undefined : source.max,
            }),
            output: example.language,
            options,
            run: (settings, input) => {
                const result = runDesign(slug, {
                    ...(settings as Record<string, string | number>),
                    ...(source ? { [source.key]: input } : {}),
                });
                return {
                    view: { kind: 'code', text: result.output, language: result.language },
                    copy: result.output,
                    filename:
                        slug +
                        '.' +
                        (result.language === 'xml'
                            ? 'svg'
                            : result.language === 'css'
                              ? 'css'
                              : 'txt'),
                    mime:
                        result.language === 'xml'
                            ? 'image/svg+xml'
                            : result.language === 'css'
                              ? 'text/css'
                              : 'text/plain',
                    ...(result.svg && { svg: result.svg }),
                    // The page's whole result, for the AI Workspace's chat view
                    data: result,
                };
            },
            shape: ({ result }) => ({ output: result.copy ?? '' }),
            ...(example.svg &&
                slug !== 'svg-inspector' && {
                    raws: {
                        svg: {
                            mime: 'image/svg+xml',
                            build: ({ result }) => (result as typeof result & { svg: string }).svg,
                        },
                    },
                }),
            example: {
                body: source ? { input: exampleInput } : {},
                result: { output: example.output },
            },
        } satisfies Endpoint,
    ];
});
