import { downloadBlob, downloadText } from '@/lib/download';
import type { FilesDownload } from '@/lib/files-downloads';
import { imageDownloads } from '@/lib/image-downloads';
import { designPicture, designTools } from '@/tools/design/pictures';
import { idleContext, ToolError } from '@/tools/define';
import { imageTools, saveImages } from '@/tools/images/index';
import { drawSvg } from '@/tools/images/page-engines';

export const svgFile = (id: string, svg: string) =>
    new File([svg], `${id.replace(/-generator$/, '')}.svg`, { type: 'image/svg+xml' });

const LABELS: Record<string, string> = {
    PNG: 'PNG (.png)',
    JPEG: 'JPEG (.jpg)',
    WebP: 'WebP (.webp)',
    SVG: 'SVG (.svg)',
    CSS: 'CSS (.css)',
    ZIP: 'Favicon package (.zip)',
    ICO: 'ICO (.ico)',
};

export function designDownloads(
    id: string,
    code: string,
    values: Record<string, unknown>,
): FilesDownload[] {
    const drawn = () => {
        const { svg, width, height } = designPicture(id, values);
        return drawSvg(svgFile(id, svg), () => ({ width, height }));
    };
    const asIcon = async (tool: string, format: string) => {
        const icon = await drawn();
        const maker = imageTools.find((one) => one.id === tool);
        const result = await maker?.run(
            [new File([icon.blob], icon.name, { type: icon.blob.type })],
            maker.options.parse({}),
            idleContext(),
        );
        const made = result ? imageDownloads(tool, result) : [];
        const wanted = made.find((item) => item.label.toLowerCase().includes(format)) ?? made[0];
        if (!wanted) throw new ToolError('The icon could not be made', 'Try PNG instead.');
        await wanted.run();
    };
    const run = async (format: string) => {
        if (format === 'ZIP') return asIcon('favicon-generator', '.zip');
        if (format === 'ICO') return asIcon('image-to-ico', '.ico');
        if (format === 'CSS')
            return downloadText(
                svgFile(id, '').name.replace('.svg', '.css'),
                `${code}\n`,
                'text/css',
            );
        if (format === 'SVG') {
            const file = svgFile(id, designPicture(id, values).svg);
            return downloadBlob(file.name, file);
        }
        const picture = await drawn();
        const [saved] =
            format === 'PNG' ? [picture] : await saveImages([picture], format, idleContext());
        if (saved) downloadBlob(saved.name, saved.blob);
    };
    const formats = designTools.find((tool) => tool.id === id)?.downloads ?? [];
    return formats.map((format) => ({ label: LABELS[format] ?? format, run: () => run(format) }));
}
