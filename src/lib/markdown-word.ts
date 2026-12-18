import type { Token, Tokens } from 'marked';
export async function markdownWordDocument(markdown: string): Promise<Blob> {
    const [D, { Lexer }] = await Promise.all([import('docx'), import('marked')]);
    type Run = InstanceType<typeof D.TextRun> | InstanceType<typeof D.ExternalHyperlink>;
    interface Style {
        bold?: boolean;
        italics?: boolean;
        strike?: boolean;
        code?: boolean;
    }
    const run = (text: string, s: Style) =>
        new D.TextRun({
            text,
            bold: s.bold,
            italics: s.italics,
            strike: s.strike,
            ...(s.code
                ? {
                      font: 'Consolas',
                      shading: { fill: 'F1F5F9', type: D.ShadingType.CLEAR, color: 'auto' },
                  }
                : {}),
        });
    const inline = (tokens: Token[] = [], s: Style = {}): Run[] =>
        tokens.flatMap((t): Run[] => {
            switch (t.type) {
                case 'strong':
                    return inline(t.tokens, { ...s, bold: true });
                case 'em':
                    return inline(t.tokens, { ...s, italics: true });
                case 'del':
                    return inline(t.tokens, { ...s, strike: true });
                case 'codespan':
                    return [run(unescape(t.text), { ...s, code: true })];
                case 'br':
                    return [new D.TextRun({ text: '', break: 1 })];
                case 'link':
                    return /^(https?:|mailto:)/i.test(t.href)
                        ? [
                              new D.ExternalHyperlink({
                                  link: t.href,
                                  children: [
                                      new D.TextRun({
                                          text: plain(t.tokens) || t.href,
                                          style: 'Hyperlink',
                                          bold: s.bold,
                                          italics: s.italics,
                                      }),
                                  ],
                              }),
                          ]
                        : inline(t.tokens, s);
                case 'image':
                    return [run('[' + (t.text || 'image') + ']', { ...s, italics: true })];
                case 'text':
                    return t.tokens ? inline(t.tokens, s) : [run(unescape(t.text), s)];
                case 'html':
                    return [];
                default:
                    return 'text' in t ? [run(unescape(String(t.text)), s)] : [];
            }
        });
    const blocks = (
        tokens: Token[],
        quote = 0,
        level = -1,
    ): (InstanceType<typeof D.Paragraph> | InstanceType<typeof D.Table>)[] =>
        tokens.flatMap((t) => {
            const indent = quote ? { left: 480 * quote } : undefined;
            switch (t.type) {
                case 'heading':
                    return [
                        new D.Paragraph({
                            heading: HEADINGS[Math.min(t.depth, 6) - 1],
                            children: inline(t.tokens),
                        }),
                    ];
                case 'paragraph':
                    return [new D.Paragraph({ indent, children: inline(t.tokens) })];
                case 'blockquote':
                    return blocks(t.tokens ?? [], quote + 1, level);
                case 'code':
                    return t.text.split('\n').map(
                        (line: string) =>
                            new D.Paragraph({
                                indent,
                                spacing: { after: 0 },
                                shading: {
                                    fill: 'F1F5F9',
                                    type: D.ShadingType.CLEAR,
                                    color: 'auto',
                                },
                                children: [
                                    new D.TextRun({ text: line, font: 'Consolas', size: 19 }),
                                ],
                            }),
                    );
                case 'list':
                    return (t.items as Tokens.ListItem[]).flatMap((item, i) => {
                        const [first, ...rest] = item.tokens;
                        const lead = first && (first.type === 'text' || first.type === 'paragraph');
                        const marker = item.task
                            ? item.checked
                                ? '☑ '
                                : '☐ '
                            : t.ordered
                              ? Number(t.start || 1) + i + '. '
                              : '';
                        const head = new D.Paragraph({
                            ...(t.ordered || item.task
                                ? { indent: { left: 360 * (level + 2) } }
                                : { bullet: { level: level + 1 } }),
                            children: [
                                new D.TextRun(marker),
                                ...(lead ? inline((first as Tokens.Text).tokens ?? [first]) : []),
                            ],
                        });
                        return [head, ...blocks(lead ? rest : item.tokens, quote, level + 1)];
                    });
                case 'table':
                    return [
                        new D.Table({
                            width: { size: 100, type: D.WidthType.PERCENTAGE },
                            rows: [t.header, ...t.rows].map(
                                (cells: Tokens.TableCell[], r: number) =>
                                    new D.TableRow({
                                        tableHeader: r === 0,
                                        children: cells.map(
                                            (cell) =>
                                                new D.TableCell({
                                                    children: [
                                                        new D.Paragraph({
                                                            children: inline(cell.tokens, {
                                                                bold: r === 0,
                                                            }),
                                                        }),
                                                    ],
                                                }),
                                        ),
                                    }),
                            ),
                        }),
                        new D.Paragraph(''),
                    ];
                case 'hr':
                    return [
                        new D.Paragraph({
                            border: {
                                bottom: {
                                    style: D.BorderStyle.SINGLE,
                                    size: 6,
                                    color: 'CBD5E1',
                                    space: 1,
                                },
                            },
                        }),
                    ];
                case 'text':
                    return [new D.Paragraph({ indent, children: inline(t.tokens ?? [t]) })];
                default:
                    return [];
            }
        });
    const HEADINGS = [
        D.HeadingLevel.HEADING_1,
        D.HeadingLevel.HEADING_2,
        D.HeadingLevel.HEADING_3,
        D.HeadingLevel.HEADING_4,
        D.HeadingLevel.HEADING_5,
        D.HeadingLevel.HEADING_6,
    ];
    const doc = new D.Document({
        sections: [{ children: blocks(Lexer.lex(markdown, { gfm: true })) }],
    });
    return D.Packer.toBlob(doc);
}
const plain = (tokens: Token[] = []): string =>
    tokens
        .map((t) =>
            'tokens' in t && t.tokens
                ? plain(t.tokens)
                : 'text' in t
                  ? unescape(String(t.text))
                  : '',
        )
        .join('');
const unescape = (text: string) =>
    text.replace(
        /&(amp|lt|gt|quot|#39);/g,
        (_, e: string) => ({ amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'" })[e] ?? '',
    );
