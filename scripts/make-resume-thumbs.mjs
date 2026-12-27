import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const address = process.env.ADDRESS ?? 'http://localhost:3300';
const folder = new URL('../public/resume-templates/', import.meta.url);
const WIDE = 476;
const TALL = 560;

const browser = await chromium.launch({ channel: 'msedge' });
const page = await browser.newPage({ viewport: { width: 794, height: 940 } });
await page.goto(`${address}/privacy`, { waitUntil: 'load' });
const names = await page.evaluate(async () => {
    const [templates, build, look, sample, layout] = await Promise.all([
        import('/src/lib/resume/templates.ts'),
        import('/src/lib/resume/build.ts'),
        import('/src/lib/resume/look.ts'),
        import('/src/lib/resume/sample.ts'),
        import('/src/lib/resume/layout.ts'),
    ]);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 320;
    const brush = canvas.getContext('2d');
    const round = (x, y, size, color) => {
        brush.fillStyle = color;
        brush.beginPath();
        brush.arc(x, y, size, 0, 7);
        brush.fill();
    };
    round(160, 160, 160, '#cbd5e1');
    brush.save();
    brush.clip();
    round(160, 128, 58, '#94a3b8');
    round(160, 312, 112, '#94a3b8');
    brush.restore();
    const face = canvas.toDataURL();
    document.body.innerHTML = '';
    document.documentElement.style.overflow = 'hidden';
    window.drawTemplate = async (name) => {
        document.body.innerHTML = '';
        const frame = document.createElement('iframe');
        frame.style.cssText =
            'position:fixed;inset:0;width:794px;height:1200px;border:0;background:#fff;z-index:99999';
        frame.srcdoc = layout.FRAME_HTML;
        document.body.append(frame);
        await new Promise((done) => (frame.onload = done));
        const shown = look.readLook({ ...look.lookOf(name), showPhoto: true });
        await layout.drawResume(
            frame.contentDocument,
            build.buildSheet(sample.SAMPLE_RESUME, shown, face),
        );
        return templates.thumbOf(name);
    };
    return templates.TEMPLATE_NAMES;
});
mkdirSync(folder, { recursive: true });
for (const name of names) {
    const path = await page.evaluate((one) => window.drawTemplate(one), name);
    const shot = await page.screenshot({
        clip: { x: 0, y: 0, width: 794, height: Math.round((794 * TALL) / WIDE) },
    });
    const small = await page.evaluate(
        async ([source, width, height]) => {
            const image = await createImageBitmap(await (await fetch(source)).blob());
            const canvas = document.createElement('canvas');
            canvas.width = width;
            canvas.height = height;
            const brush = canvas.getContext('2d');
            brush.imageSmoothingQuality = 'high';
            brush.drawImage(image, 0, 0, width, height);
            return canvas.toDataURL('image/webp', 0.82).split(',')[1];
        },
        [`data:image/png;base64,${shot.toString('base64')}`, WIDE, TALL],
    );
    writeFileSync(new URL(path.split('/').pop(), folder), Buffer.from(small, 'base64'));
}
await browser.close();
console.log(`${names.length} pictures made`);
