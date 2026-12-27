import {
    ArcElement,
    BarController,
    BarElement,
    BubbleController,
    CategoryScale,
    Chart,
    DoughnutController,
    Filler,
    Legend,
    LinearScale,
    LineController,
    LineElement,
    PieController,
    PointElement,
    PolarAreaController,
    RadarController,
    RadialLinearScale,
    ScatterController,
    Title,
    Tooltip,
    type ChartConfiguration,
    type Plugin,
    type TooltipItem,
} from 'chart.js';

import { motionAllowed } from '@/lib/appearance';
import type { ChartConfig, ChartPoint } from '@/tools/data/chart-generator';

Chart.register(
    ArcElement,
    BarController,
    BarElement,
    BubbleController,
    CategoryScale,
    DoughnutController,
    Filler,
    Legend,
    LinearScale,
    LineController,
    LineElement,
    PieController,
    PointElement,
    PolarAreaController,
    RadarController,
    RadialLinearScale,
    ScatterController,
    Title,
    Tooltip,
    {
        id: 'customCanvasBackgroundColor',
        beforeDraw: ({ ctx, width, height }, _event, { color }: { color?: string }) => {
            ctx.save();
            ctx.globalCompositeOperation = 'destination-over';
            ctx.fillStyle = color ?? '#ffffff';
            ctx.fillRect(0, 0, width, height);
            ctx.restore();
        },
    },
    {
        id: 'pointerAtAnySize',
        beforeEvent: (chart, args) => {
            const native = args.event.native as MouseEvent & Partial<TouchEvent>;
            const point = native.touches?.[0] ?? native;
            const box = chart.canvas.getBoundingClientRect();
            args.event.x = ((point.clientX - box.left) / box.width) * chart.width;
            args.event.y = ((point.clientY - box.top) / box.height) * chart.height;
            args.inChartArea = chart.isPointInArea({ x: args.event.x, y: args.event.y });
        },
    } satisfies Plugin,
);

Chart.defaults.font.family =
    "'Inter Variable', 'Bangla UI', 'Hindi UI', 'Arabic UI', system-ui, sans-serif";

const bubbleLabel = ({ dataset, raw }: TooltipItem<'bubble'>) => {
    const { x, y, size } = raw as ChartPoint;
    return `${dataset.label}: (${x}, ${y}) · ${size}`;
};

function ready(config: ChartConfig, more: Record<string, unknown>) {
    const made = structuredClone(config);
    return {
        ...made,
        options: {
            ...made.options,
            ...more,
            plugins: {
                ...made.options.plugins,
                ...(config.type === 'bubble'
                    ? { tooltip: { callbacks: { label: bubbleLabel } } }
                    : {}),
            },
        },
    } as unknown as ChartConfiguration;
}

const shapeOf = ({ type, options }: ChartConfig) =>
    [type, options.indexAxis, options.aspectRatio].join();

export type LiveChart = { chart: Chart; shape: string };

export function showChart(canvas: HTMLCanvasElement, config: ChartConfig, live?: LiveChart) {
    const shape = shapeOf(config);
    const next = ready(config, { animation: motionAllowed() ? { duration: 350 } : false });
    if (live?.shape === shape) {
        live.chart.data = next.data;
        live.chart.options = next.options ?? {};
        live.chart.update();
        return live;
    }
    live?.chart.destroy();
    return { chart: new Chart(canvas, next), shape };
}

export function chartPicture(config: ChartConfig) {
    const canvas = document.createElement('canvas');
    canvas.width = 960;
    canvas.height = Math.round(960 / config.options.aspectRatio);
    const chart = new Chart(
        canvas,
        ready(config, { animation: false, responsive: false, devicePixelRatio: 2 }),
    );
    return new Promise<Blob | null>((done) => {
        canvas.toBlob((blob) => {
            chart.destroy();
            done(blob);
        }, 'image/png');
    });
}
