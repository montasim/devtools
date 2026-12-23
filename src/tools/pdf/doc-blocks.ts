import { escapeHtml } from '@/lib/markdown';
import type { Block, Grid } from '@/tools/pdf/page-layout';
import { lineRuns } from '@/tools/pdf/to-word';

type Look = { bold: boolean; italic: boolean };
type Part = Look & { text: string };

export function partsOf(block: Block): Part[] {
    const parts: Part[] = [];
    const add = (text: string, { bold, italic }: Look) => {
        const last = parts.at(-1);
        if (last && last.bold === bold && last.italic === italic) last.text += text;
        else parts.push({ text, bold, italic });
    };
    for (const [index, line] of block.lines.entries())
        for (const [at, run] of lineRuns(line).entries()) {
            const last = parts.at(-1);
            if (at || !last || !index) add(run.lead === '\t' ? ' ' : run.lead, run);
            else if (/[a-z]-$/.test(last.text) && /^[a-z]/.test(run.text))
                last.text = last.text.slice(0, -1);
            else add(' ', last);
            add(run.text, run);
        }
    const [first] = parts;
    if (block.kind === 'bullet' && first) first.text = first.text.replace(/^\S+\s*/, '');
    const all = parts.every((part) => part.bold);
    return parts
        .filter((part) => part.text)
        .map((part) => ({ ...part, bold: part.bold && !(all && block.kind.startsWith('h')) }));
}

const plainMarkdown = (text: string) =>
    text.replace(/([\\`*_[\]<>])/g, '\\$1').replace(/^([#+-]|>)(?=\s)/, '\\$1');

const wrapped = (text: string, mark: string) => {
    const [, before = '', words = '', after = ''] = /^(\s*)([\s\S]*?)(\s*)$/.exec(text) ?? [];
    return words && mark ? `${before}${mark}${words}${mark}${after}` : text;
};

function gridMarkdown({ rows, widths }: Grid) {
    const cells = rows.map((row) =>
        row.flatMap((cell) => [
            plainMarkdown(cell.text).replaceAll('|', '\\|'),
            ...Array.from({ length: cell.span - 1 }, () => ''),
        ]),
    );
    const [head = [], ...rest] = cells;
    const line = (row: string[]) => `| ${widths.map((_, at) => row[at] ?? '').join(' | ')} |`;
    return [line(head), `| ${widths.map(() => '---').join(' | ')} |`, ...rest.map(line)].join('\n');
}

const MARKS: Record<string, string> = { h1: '# ', h2: '## ', h3: '### ', bullet: '- ' };
const listed = (block?: Block) => block?.kind === 'bullet' || block?.kind === 'number';

export function docMarkdown(blocks: Block[]) {
    return blocks
        .filter((block) => block.kind !== 'picture')
        .map((block, index, kept) => {
            const close = listed(block) && kept[index - 1]?.kind === block.kind;
            const text = block.grid
                ? gridMarkdown(block.grid)
                : partsOf(block)
                      .map((part, at) =>
                          wrapped(
                              at
                                  ? plainMarkdown(` ${part.text}`).slice(1)
                                  : plainMarkdown(part.text),
                              `${part.bold ? '**' : ''}${part.italic ? '*' : ''}`,
                          ),
                      )
                      .join('');
            return `${index ? (close ? '\n' : '\n\n') : ''}${MARKS[block.kind] ?? ''}${text}`;
        })
        .join('');
}

function gridHtml({ rows, ruled }: Grid) {
    const head = !ruled || Boolean(rows[0]?.every((cell) => cell.bold));
    return `<table>\n${rows
        .map((row, index) => {
            const tag = index === 0 && head ? 'th' : 'td';
            return `<tr>${row
                .map(
                    (cell) =>
                        `<${tag}${cell.span > 1 ? ` colspan="${cell.span}"` : ''}>${escapeHtml(cell.text)}</${tag}>`,
                )
                .join('')}</tr>`;
        })
        .join('\n')}\n</table>`;
}

export const docHtml = (blocks: Block[], picture?: (block: Block) => string | undefined) =>
    blocks
        .map((block) => {
            if (block.grid) return gridHtml(block.grid);
            if (block.kind === 'picture') {
                const source = picture?.(block);
                return source ? `<p><img src="${source}" alt=""/></p>` : '';
            }
            const text = partsOf(block)
                .map((part) => {
                    const inner = part.italic
                        ? `<em>${escapeHtml(part.text)}</em>`
                        : escapeHtml(part.text);
                    return part.bold ? `<strong>${inner}</strong>` : inner;
                })
                .join('');
            if (block.kind === 'bullet') return `<ul><li>${text}</li></ul>`;
            const tag = block.kind === 'number' ? 'p' : block.kind;
            return `<${tag}>${text}</${tag}>`;
        })
        .filter(Boolean)
        .join('\n')
        .replaceAll('</ul>\n<ul>', '\n');
