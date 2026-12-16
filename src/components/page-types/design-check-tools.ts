export const SAMPLE_SVG =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="#21804f"/><path d="M38 62l15 15 30-34" fill="none" stroke="#fff" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function svgElements(svg: string) {
    const counts = new Map<string, number>();
    for (const match of svg.matchAll(/<([a-zA-Z][\w:-]*)/g)) {
        counts.set(match[1], (counts.get(match[1]) ?? 0) + 1);
    }
    return [...counts].map(([tag, count]) => [tag, String(count)]);
}

export function svgSize(svg: string) {
    const box = /viewBox="([^"]+)"/.exec(svg)?.[1].split(/[\s,]+/);
    return box?.length === 4 ? `${box[2]} × ${box[3]}` : 'No viewBox';
}

console.assert(
    svgElements(SAMPLE_SVG).join('|') === 'svg,1|circle,1|path,1',
    'counts each element',
);
console.assert(svgSize(SAMPLE_SVG) === '120 × 120', 'reads the viewBox size');
