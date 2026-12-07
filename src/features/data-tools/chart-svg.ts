import { escapeHtml } from '@/features/json/engine/types';
import type { CsvChart } from './csv-studio';

const C = ['#238c62', '#3b73c5', '#8764bf', '#cb7938', '#1b839c', '#bd5475', '#52813d', '#b99727'];
const number = (v: number) =>
    Number(v.toPrecision(5)).toLocaleString('en', { maximumSignificantDigits: 5 });
const name = (value: string, max = 20) => {
    const characters = [
        ...value.replace(
            /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uD800-\uDFFF\uFFFE\uFFFF]/gu,
            '\uFFFD',
        ),
    ];
    return escapeHtml(
        characters.length > max ? characters.slice(0, max - 1).join('') + '…' : characters.join(''),
    );
};

export function chartSvg(chart: CsvChart): string {
    if (!chart.points.length) return '';
    const { points, type, xLabel, yLabel } = chart;
    const width = 720;
    const height = 400;
    const bounds = { left: 86, right: 690, top: 28, bottom: 326 };
    const elements: string[] = [];
    const label = (x: number, y: number, value: string, anchor = 'middle') =>
        `<text x="${x}" y="${y}" text-anchor="${anchor}">${name(value, 36)}</text>`;
    if (type === 'pie') {
        const total = points.reduce((sum, point) => sum + point.y, 0);
        let start = -Math.PI / 2;
        const cx = 225,
            cy = 199,
            radius = 151;
        points.forEach(({ y, label: title }, i) => {
            const color = C[i % C.length];
            const share = y / total;
            const arc = share * Math.PI * 2;
            const end = start + arc;
            const x1 = cx + radius * Math.cos(start),
                y1 = cy + radius * Math.sin(start);
            const x2 = cx + radius * Math.cos(end),
                y2 = cy + radius * Math.sin(end);
            const shape =
                share === 1
                    ? `<circle cx="${cx}" cy="${cy}" r="${radius}"`
                    : `<path d="M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${arc > Math.PI ? 1 : 0} 1 ${x2} ${y2} Z"`;
            elements.push(
                `${shape} fill="${color}" stroke="white" stroke-width="1.5"><title>${name(title, 70)}: ${number(y)} (${number(share * 100)}%)</title>${share === 1 ? '</circle>' : '</path>'}`,
            );
            if (i < 13) {
                const yy = 38 + i * 25;
                elements.push(
                    `<rect x="405" y="${yy - 10}" width="11" height="11" rx="2" fill="${color}"/>`,
                );
                elements.push(
                    label(424, yy, title, 'start'),
                    label(686, yy, number(share * 100) + '%', 'end'),
                );
            }
            start = end;
        });
        if (points.length > 13)
            elements.push(label(405, 368, 'See the data table for other categories.', 'start'));
    } else {
        const discrete = type === 'bar' || type === 'histogram';
        const w = bounds.right - bounds.left;
        const h = bounds.bottom - bounds.top;
        const yValues = points.map((point) => point.y);
        let low = Math.min(...yValues);
        let high = Math.max(...yValues);
        if (discrete) {
            low = Math.min(0, low);
            high = Math.max(0, high);
        }
        if (low === high) {
            low -= Math.abs(low) * 0.05 || 1;
            high += Math.abs(high) * 0.05 || 1;
        }
        const xs = points.map(({ x }, i) => x ?? i);
        const minX = Math.min(...xs),
            maxX = Math.max(...xs);
        const x = (i: number) =>
            bounds.left +
            (discrete
                ? (i + 0.5) / points.length
                : maxX === minX
                  ? 0.5
                  : (xs[i] - minX) / (maxX - minX)) *
                w;
        const y = (n: number) => bounds.bottom - ((n - low) / (high - low)) * h;
        for (let i = 0; i <= 5; i++) {
            const value = low + ((high - low) * i) / 5;
            const yy = y(value);
            elements.push(
                `<line x1="${bounds.left}" y1="${yy}" x2="${bounds.right}" y2="${yy}" stroke="#dbe5ee"/>`,
                label(bounds.left - 8, yy + 4, number(value), 'end'),
            );
        }
        elements.push(
            `<line x1="${bounds.left}" y1="${bounds.top}" x2="${bounds.left}" y2="${bounds.bottom}" stroke="#8395ac"/>`,
        );
        if (type === 'line')
            elements.push(
                `<polyline fill="none" stroke="${C[0]}" stroke-width="2.5" points="${points.map((p, i) => x(i) + ',' + y(p.y)).join(' ')}"/>`,
            );
        const dx = w / points.length;
        const step = Math.ceil(points.length / 7);
        points.forEach((point, i) => {
            const info = `<title>${name(point.label, 70)}: ${number(point.y)}</title>`;
            if (discrete) {
                const zero = y(0);
                const yy = y(point.y);
                elements.push(
                    `<rect x="${x(i) - dx * 0.38}" y="${Math.min(zero, yy)}" width="${dx * 0.76}" height="${Math.abs(zero - yy)}" rx="2" fill="${C[0]}">${info}</rect>`,
                );
            } else
                elements.push(
                    `<circle cx="${x(i)}" cy="${y(point.y)}" r="${points.length > 100 ? 2 : 4}" fill="${C[0]}" opacity=".85">${info}</circle>`,
                );
            if (i % step === 0 && type !== 'scatter')
                elements.push(label(x(i), bounds.bottom + 19, point.label.slice(0, 12)));
        });
        if (type === 'scatter')
            for (let i = 0; i <= 5; i++)
                elements.push(
                    label(
                        bounds.left + (w * i) / 5,
                        bounds.bottom + 19,
                        number(minX + ((maxX - minX) * i) / 5),
                    ),
                );
        elements.push(label((bounds.left + bounds.right) / 2, 375, xLabel));
        elements.push(
            `<text x="18" y="175" text-anchor="middle" transform="rotate(-90 18 175)">${name(yLabel, 40)}</text>`,
        );
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img"><title>${name(yLabel)} by ${name(xLabel)}</title><rect width="100%" height="100%" rx="12" fill="#fff"/><g font-family="system-ui,sans-serif" font-size="12" fill="#33445a">${elements.join('')}</g></svg>`;
}
