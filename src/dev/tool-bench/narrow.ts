/**
 * Which tasks a request can go to, from what was pasted. A task takes the kind of its own
 * documented example; URL, HTML and code tasks take plain text too (a link without https://, text to
 * encode as entities); with nothing pasted, only tasks that need no input, or where it is optional.
 */
import { detect, type Kind } from '@/features/ai/tool-commands/detect';
import type { Task } from './task-actions';

const asText = (v: unknown) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v));

export function kindsOf(t: Task): Set<Kind> {
    if (t.input === 'none') return new Set();
    const kind = detect(asText(t.example.input ?? t.example.a)) ?? 'text';
    if (kind === 'xml') return new Set(['xml', 'html']); // <p><b>x</b></p> is XML too
    return new Set(['url', 'html', 'code'].includes(kind) ? [kind, 'text'] : [kind]);
}

export function narrow(tasks: readonly Task[], input: string | null | undefined) {
    const kind = detect(input);
    const kinds = tasks.map(kindsOf);
    return tasks.flatMap((t, i) => {
        const fits =
            kind === null
                ? t.input === 'none' || t.optional
                : t.input !== 'none' && (kinds[i].has(kind) || kinds[i].has('text'));
        return fits ? [i] : [];
    });
}
