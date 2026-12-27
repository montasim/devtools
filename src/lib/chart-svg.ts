import type { ChartData } from '@/lib/csv-table';

const COLORS = [
    '#3b73c5',
    '#cb7938',
    '#238c62',
    '#bd5475',
    '#8764bf',
    '#1b839c',
    '#b99727',
    '#52813d',
];
const WIDTH = 720;
const HEIGHT = 400;
const LEFT = 86;
const RIGHT = 690;
const TOP = 28;
const BOTTOM = 326;

const number = (value: number) =>
    value.toLocaleString('en', { maximumSignificantDigits: 5 }).replace('-', '−');

function tickText(value: number, ticks: number[]) {
    const step = Math.abs((ticks[1] ?? 1) - (ticks[0] ?? 0));
    const size = Math.abs(value);
    const decimals = (unit: number) =>
        Math.min(20, Math.max(0, -Math.floor(Math.log10(step / unit) + 1e-9)));
    if (size >= 1e15) {
        const power = Math.floor(Math.log10(size) + 1e-9);
        const digits = Math.min(4, decimals(10 ** power));
        return `${Number((value / 10 ** power).toFixed(digits))} × 10^${power}`.replace('-', '−');
    }
    const unit = size >= 1e12 ? 1e12 : size >= 1e9 ? 1e9 : 1;
    return value
        .toLocaleString('en', {
            notation: unit > 1 ? 'compact' : 'standard',
            maximumFractionDigits: decimals(unit),
        })
        .replace('-', '−');
}

const label = (text: string, most: number) => {
    const letters = [...text.replace(/[\p{Cc}\p{Cs}]/gu, ' ')];
    return (letters.length > most ? `${letters.slice(0, most - 1).join('')}…` : letters.join(''))
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;');
};

const words = (x: number, y: number, text: string, anchor = 'middle', most = 36) =>
    `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${anchor}">${label(text, most)}</text>`;

export function niceTicks(low: number, high: number) {
    const rough = (high - low || Math.abs(high) || 1) / 5;
    const power = 10 ** Math.floor(Math.log10(rough));
    const step = ([1, 2, 5, 10].find((size) => size * power >= rough * 0.999) ?? 10) * power;
    const first = Math.floor(low / step + 1e-9);
    const last = Math.max(first + 1, Math.ceil(high / step - 1e-9));
    return Array.from({ length: last - first + 1 }, (_, index) =>
        Number(((first + index) * step).toPrecision(12)),
    );
}

function pie(chart: ChartData) {
    const slices = [...chart.bars].filter((bar) => bar.value > 0).sort((a, b) => b.value - a.value);
    const shown =
        slices.length > 13
            ? [
                  ...slices.slice(0, 12),
                  {
                      label: `${slices.length - 12} others`,
                      value: slices.slice(12).reduce((sum, bar) => sum + bar.value, 0),
                  },
              ]
            : slices;
    const total = shown.reduce((sum, bar) => sum + bar.value, 0);
    let angle = -Math.PI / 2;
    return shown
        .map((bar, index) => {
            const color = COLORS[index % COLORS.length] ?? '';
            const share = bar.value / total;
            const start = angle;
            angle += share * Math.PI * 2;
            const at = (turn: number) =>
                `${(225 + 151 * Math.cos(turn)).toFixed(2)} ${(199 + 151 * Math.sin(turn)).toFixed(2)}`;
            const shape =
                share > 0.99999
                    ? `<circle cx="225" cy="199" r="151" fill="${color}"/>`
                    : `<path d="M225 199L${at(start)}A151 151 0 ${share > 0.5 ? 1 : 0} 1 ${at(angle)}Z" fill="${color}" stroke="#fff" stroke-width="1.5"/>`;
            const row = 46 + index * 25;
            return `${shape}<rect x="405" y="${row - 10}" width="11" height="11" rx="2" fill="${color}"/>${words(424, row, bar.label, 'start', 26)}${words(686, row, `${number(bar.value)} · ${(share * 100).toFixed(1)}%`, 'end')}`;
        })
        .join('');
}

function axes(chart: ChartData) {
    const { kind, bars, points } = chart;
    const solid = kind === 'bar' || kind === 'histogram';
    const values =
        kind === 'scatter' ? points.map((point) => point.y) : bars.map((bar) => bar.value);
    const least = values.reduce((low, value) => Math.min(low, value), Infinity);
    const most = values.reduce((high, value) => Math.max(high, value), -Infinity);
    const ticks = niceTicks(solid ? Math.min(0, least) : least, solid ? Math.max(0, most) : most);
    const low = ticks[0] ?? 0;
    const high = ticks[ticks.length - 1] ?? 1;
    const y = (value: number) => BOTTOM - ((value - low) / (high - low)) * (BOTTOM - TOP);
    const grid = ticks
        .map(
            (tick) =>
                `<line x1="${LEFT}" y1="${y(tick).toFixed(1)}" x2="${RIGHT}" y2="${y(tick).toFixed(1)}" stroke="${tick === 0 ? '#8395ac' : '#dbe5ee'}"/>${words(LEFT - 8, y(tick) + 4, tickText(tick, ticks), 'end')}`,
        )
        .join('');
    if (kind === 'scatter') {
        const xs = points.map((point) => point.x);
        const across = niceTicks(
            xs.reduce((min, value) => Math.min(min, value), Infinity),
            xs.reduce((max, value) => Math.max(max, value), -Infinity),
        );
        const from = across[0] ?? 0;
        const span = (across[across.length - 1] ?? 1) - from;
        const x = (value: number) => LEFT + ((value - from) / span) * (RIGHT - LEFT);
        return `${grid}${across.map((tick) => words(x(tick), BOTTOM + 19, tickText(tick, across))).join('')}${points
            .map(
                (point) =>
                    `<circle cx="${x(point.x).toFixed(1)}" cy="${y(point.y).toFixed(1)}" r="${points.length > 100 ? 2 : 4}" fill="${COLORS[0]}" fill-opacity=".8"/>`,
            )
            .join('')}`;
    }
    const step = (RIGHT - LEFT) / bars.length;
    const every = Math.ceil(bars.length / 8);
    const x = (index: number) => LEFT + step * (index + 0.5);
    const names = bars
        .map((bar, index) =>
            index % every ? '' : words(x(index), BOTTOM + 19, bar.label, 'middle', 12),
        )
        .join('');
    const marks =
        kind === 'line'
            ? `<polyline fill="none" stroke="${COLORS[0]}" stroke-width="2.5" stroke-linejoin="round" points="${bars.map((bar, index) => `${x(index).toFixed(1)},${y(bar.value).toFixed(1)}`).join(' ')}"/>${
                  bars.length > 60
                      ? ''
                      : bars
                            .map(
                                (bar, index) =>
                                    `<circle cx="${x(index).toFixed(1)}" cy="${y(bar.value).toFixed(1)}" r="3.5" fill="${COLORS[0]}"/>`,
                            )
                            .join('')
              }`
            : bars
                  .map((bar, index) => {
                      const wide = step * (kind === 'histogram' ? 0.96 : 0.72);
                      return `<rect x="${(x(index) - wide / 2).toFixed(1)}" y="${Math.min(y(0), y(bar.value)).toFixed(1)}" width="${wide.toFixed(1)}" height="${Math.abs(y(0) - y(bar.value)).toFixed(1)}" fill="${COLORS[0]}"/>`;
                  })
                  .join('');
    return grid + marks + names;
}

export const lineChart = (
    title: string,
    across: string,
    up: string,
    points: (readonly [string, number])[],
) =>
    chartSvg(
        {
            kind: 'line',
            bars: points.map(([name, value]) => ({ label: name, value })),
            points: [],
            caption: title,
            across,
            up,
        },
        across,
        up,
    );

export function chartSvg(chart: ChartData, across: string, up: string) {
    const body =
        chart.kind === 'pie'
            ? pie(chart)
            : `${axes(chart)}${words((LEFT + RIGHT) / 2, 378, across)}<text x="18" y="177" text-anchor="middle" transform="rotate(-90 18 177)">${label(up, 40)}</text>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img"><title>${label(chart.caption, 120)}</title><rect width="100%" height="100%" fill="#fff"/><g font-family="system-ui,sans-serif" font-size="12" fill="#33445a">${body}</g></svg>`;
}

console.assert(
    niceTicks(0, 42).join() === '0,10,20,30,40,50' && niceTicks(-3, 7).join() === '-4,-2,0,2,4,6,8',
    'axis ticks are round numbers that cover the data',
);
