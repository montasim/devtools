import { downloadBlob, downloadText } from '@/lib/download';
import { fileNameFor } from '@/lib/shown-result';
import { chartTable, chartTitle, type ChartConfig } from '@/tools/data/chart-generator';

const MOST_ROWS = 1000;

const escaped = (text: string) =>
    text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const cells = (row: string[], tag: 'th' | 'td') =>
    row.map((cell) => `<${tag}>${escaped(cell)}</${tag}>`).join('');

export function chartPage(name: string, config: ChartConfig, library: string) {
    const title = escaped(chartTitle(config) || name);
    const { columns, rows } = chartTable(config);
    const table =
        rows.length > MOST_ROWS
            ? ''
            : `<details><summary>Data</summary><table><thead><tr>${cells(columns, 'th')}</tr></thead><tbody>${rows.map((row) => `<tr>${cells(row, 'td')}</tr>`).join('\n')}</tbody></table></details>`;
    return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${title}</title>
<style>
body { margin: 0; padding: 20px; font: 14px/1.5 system-ui, sans-serif; }
main { max-width: 960px; margin: 0 auto; }
details { margin-top: 16px; }
table { margin-top: 8px; border-collapse: collapse; }
th, td { padding: 4px 10px; border: 1px solid #d4d4d4; text-align: start; }
</style>
</head>
<body>
<main>
<div><canvas id="chart" role="img" aria-label="${title}"></canvas></div>
${table}
</main>
<script>
${library.replace(/\n\/\/# sourceMappingURL=.*\s*$/, '\n')}
</script>
<script>
const config = ${JSON.stringify(config, null, 2).replace(/</g, '\\u003c')};
if (config.type === 'bubble')
  config.options.plugins.tooltip = { callbacks: { label: ({ dataset, raw }) =>
    dataset.label + ': (' + raw.x + ', ' + raw.y + ') · ' + raw.size } };
config.plugins = [{
  id: 'customCanvasBackgroundColor',
  beforeDraw: ({ ctx, width, height }, _event, { color }) => {
    ctx.save();
    ctx.globalCompositeOperation = 'destination-over';
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  },
}];
Chart.defaults.font.family = 'Inter, system-ui, sans-serif';
new Chart(document.getElementById('chart'), config);
</script>
</body>
</html>
`;
}

export async function saveChart(name: string, label: string, result: string) {
    const config = JSON.parse(result) as ChartConfig;
    if (label === 'HTML') {
        const { default: library } =
            await import('../../node_modules/chart.js/dist/chart.umd.min.js?raw');
        downloadText(fileNameFor(name, 'html'), chartPage(name, config, library), 'text/html');
        return;
    }
    const { chartPicture } = await import('@/lib/chart-engine');
    const picture = await chartPicture(config);
    if (picture) downloadBlob(fileNameFor(name, 'png'), picture);
}
