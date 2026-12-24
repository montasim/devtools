export type SvgFacts = {
    size: string;
    viewBox: string;
    bytes: number;
    elements: [string, number][];
    colors: string[];
    warnings: string[];
};

export function svgFacts(source: string): SvgFacts | { problem: string } {
    const parsed = new DOMParser().parseFromString(source.trim(), 'image/svg+xml');
    const root = parsed.documentElement;
    const failed = parsed.querySelector('parsererror');
    if (failed || root.localName !== 'svg') {
        const line = /line (\d+)/.exec(failed?.textContent ?? '')?.[1];
        return {
            problem: failed
                ? `The code isn’t valid SVG${line ? `: check line ${line}` : ''}. A tag may not be closed.`
                : `This starts with <${root.localName}>, not <svg>.`,
        };
    }
    const all = [root, ...root.querySelectorAll('*')];
    const counts = new Map<string, number>();
    const colors = new Set<string>();
    let handlers = 0;
    let remote = 0;
    for (const element of all) {
        counts.set(element.tagName, (counts.get(element.tagName) ?? 0) + 1);
        for (const { name, value } of element.attributes) {
            if (/^on/i.test(name)) handlers++;
            if (/^(xlink:)?href$/.test(name) && /^\s*(https?:)?\/\//i.test(value)) remote++;
            if (['fill', 'stroke', 'stop-color', 'color', 'flood-color'].includes(name)) {
                if (!/^(none|url\(|inherit|transparent)/i.test(value)) colors.add(value.trim());
            }
            if (name === 'style')
                for (const match of value.matchAll(
                    /(?:fill|stroke|stop-color|color)\s*:\s*([^;]+)/g,
                )) {
                    const color = (match[1] ?? '').trim();
                    if (!/^(none|url\(|inherit|transparent)/i.test(color)) colors.add(color);
                }
        }
    }
    const width = root.getAttribute('width');
    const height = root.getAttribute('height');
    const viewBox = root.getAttribute('viewBox') ?? '';
    const box = viewBox.trim().split(/[\s,]+/);
    return {
        size:
            width && height
                ? `${width} × ${height}`
                : box.length === 4
                  ? `${box[2]} × ${box[3]}`
                  : 'Not set',
        viewBox: viewBox || 'None',
        bytes: new TextEncoder().encode(source).length,
        elements: [...counts].sort((a, b) => b[1] - a[1]),
        colors: [...colors],
        warnings: [
            ...(counts.get('script') ? ['It contains a script'] : []),
            ...(handlers ? ['It runs code on events, such as onclick'] : []),
            ...(remote ? ['It loads something from another address'] : []),
            ...(viewBox ? [] : ['No viewBox, so it can’t scale']),
            ...(counts.get('foreignObject') ? ['It embeds HTML with foreignObject'] : []),
        ],
    };
}
