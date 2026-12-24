export type PageLayout = {
    paper: 'a4' | 'letter';
    font: 'sans' | 'serif' | 'mono';
    fontSize: number;
    margin: number;
    pageNumbers: boolean;
    title: string;
};

export const PAGE_LAYOUT: PageLayout = {
    paper: 'a4',
    font: 'sans',
    fontSize: 11,
    margin: 20,
    pageNumbers: false,
    title: '',
};

const FAMILIES: Record<PageLayout['font'], string> = {
    sans: 'Inter,ui-sans-serif,system-ui,"Segoe UI",Arial,sans-serif',
    serif: 'Georgia,"Times New Roman",Times,serif',
    mono: '"JetBrains Mono",ui-monospace,Consolas,"Courier New",monospace',
};

export const pageLayoutOf = (id: string | undefined, options: Record<string, unknown>) =>
    id === 'text-to-pdf' || id === 'markdown-to-pdf' ? (options as PageLayout) : undefined;

export const paperName = (layout: PageLayout) => (layout.paper === 'letter' ? 'Letter' : 'A4');

export function layoutCss(layout: PageLayout) {
    const numbers = layout.pageNumbers
        ? '@bottom-center{content:counter(page) " / " counter(pages);font:9pt sans-serif;color:#64748b}'
        : '';
    return [
        `@page{size:${layout.paper === 'letter' ? 'letter' : 'A4'};margin:${layout.margin}mm;${numbers}}`,
        `body{font-family:${FAMILIES[layout.font]};font-size:${layout.fontSize}pt}`,
        '.doc-title{font-size:1.9em;line-height:1.25;margin:0 0 .9em;font-weight:650}',
    ].join('\n');
}

console.assert(
    layoutCss({ ...PAGE_LAYOUT, paper: 'letter', pageNumbers: true }).includes(
        '@page{size:letter;margin:20mm;@bottom-center',
    ),
    'print layout carries the paper, margins and page numbers',
);
