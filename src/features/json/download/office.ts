import type { Change, Json, Language } from '../engine';
import { colouredLines, INK } from './documents';

/** Word (.docx): coloured text, comparison changes, and optional illustrations. Loaded on demand. */
export async function wordDocument(opts: {
    title: string;
    meta: string;
    code?: { text: string; language: Language };
    changes?: Change[];
    png?: { data: ArrayBuffer; size: number };
}): Promise<Blob> {
    const D = await import('docx');
    const hex = (c: string) => c.replace('#', '');
    const mono = (text: string, color = INK) =>
        new D.TextRun({ text, font: 'Consolas', size: 19, color: hex(color) });
    const tone: Record<Change['kind'], string> = {
        added: '1C6642',
        removed: 'BE123C',
        changed: 'B45309',
        moved: '0369A1',
    };

    const body = opts.changes
        ? opts.changes.map(
              (c) =>
                  new D.Paragraph({
                      spacing: { after: 80 },
                      children: [
                          new D.TextRun({
                              text: `${c.kind[0].toUpperCase()}${c.kind.slice(1)}  `,
                              bold: true,
                              color: tone[c.kind],
                          }),
                          mono(c.path),
                          ...(c.kind === 'changed'
                              ? [
                                    mono(
                                        `  ${JSON.stringify(c.from)} → ${JSON.stringify(c.to)}`,
                                        '#475569',
                                    ),
                                ]
                              : c.kind === 'added'
                                ? [mono(`  ${JSON.stringify(c.to)}`, '#475569')]
                                : c.kind === 'removed'
                                  ? [mono(`  was ${JSON.stringify(c.from)}`, '#475569')]
                                  : []),
                      ],
                  }),
          )
        : colouredLines(opts.code?.text ?? '', opts.code?.language ?? 'text').map(
              (runs) =>
                  new D.Paragraph({
                      spacing: { after: 0, line: 276 },
                      children: runs.length ? runs.map((r) => mono(r.text, r.color)) : [mono('')],
                  }),
          );

    const doc = new D.Document({
        sections: [
            {
                children: [
                    new D.Paragraph({
                        heading: D.HeadingLevel.HEADING_1,
                        children: [new D.TextRun(opts.title)],
                    }),
                    new D.Paragraph({
                        children: [new D.TextRun({ text: opts.meta, color: '64748B', size: 18 })],
                    }),
                    new D.Paragraph(''),
                    ...body,
                    ...(opts.png
                        ? [
                              new D.Paragraph({
                                  children: [
                                      new D.ImageRun({
                                          type: 'png',
                                          data: opts.png.data,
                                          transformation: {
                                              width: opts.png.size,
                                              height: opts.png.size,
                                          },
                                      }),
                                  ],
                              }),
                          ]
                        : []),
                ],
            },
        ],
    });
    return D.Packer.toBlob(doc);
}

/** Excel (.xlsx) from rows and columns. Loaded on demand. */
export async function spreadsheet(
    cols: string[],
    rows: Record<string, Json | undefined>[],
): Promise<Blob> {
    const X = await import('xlsx');
    const ws = X.utils.json_to_sheet(rows, { header: cols });
    const wb = X.utils.book_new();
    X.utils.book_append_sheet(wb, ws, 'Data');
    const data = X.write(wb, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
    return new Blob([data], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
}
