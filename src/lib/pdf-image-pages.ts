import { idleContext } from '@/tools/define';
import { reading } from '@/tools/images/options';
import { imageTools } from '@/tools/images/index';
import { isPicture } from '@/tools/pdf/report';

const isOther = (file: File) => !isPicture(file) && !/\.pdf$/i.test(file.name);

export async function imagePages(convert: File[], files: File[]) {
    if (!convert.some((file) => isPicture(file) || isOther(file))) return files;
    const tool = imageTools.find((one) => one.id === 'images-to-pdf');
    if (!tool) return files;
    const made: File[] = [];
    for (const file of files) {
        if (!isPicture(file)) {
            if (isOther(file)) {
                const { anyToPdf } = await import('@/tools/pdf/any-file');
                const { files: pdfs } = await anyToPdf(file, reading({}), idleContext());
                made.push(
                    ...pdfs.map(
                        ({ blob, name }) => new File([blob], name, { type: 'application/pdf' }),
                    ),
                );
            } else made.push(file);
            continue;
        }
        const result = await tool.run([file], tool.options.parse({}), idleContext());
        const [page] = result.files;
        const pdf = [page, ...(result.extras ?? [])].find(
            (one) => one?.blob.type === 'application/pdf',
        );
        if (pdf)
            made.push(
                new File([pdf.blob], file.name.replace(/\.[^.]+$/, '.pdf'), {
                    type: 'application/pdf',
                }),
            );
    }
    return made;
}
