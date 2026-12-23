import { ToolError } from '@/tools/define';
import { count } from '@/tools/images/report';
import type { PdfEngine } from '@/tools/pdf/pages';
import type { PdfResult } from '@/tools/pdf/report';

const numbered = (names: string[]) => {
    const used = new Map<string, number>();
    return names.map((name) => {
        const times = (used.get(name) ?? 0) + 1;
        used.set(name, times);
        return times > 1 ? name.replace(/(\.[^.]+)?$/, ` (${times})$1`) : name;
    });
};

export const eachFile =
    (engine: PdfEngine): PdfEngine =>
    async (files, o, context) => {
        if (files.length < 2) return engine(files, o, context);
        const made: PdfResult[] = [];
        const failed: [string, string][] = [];
        for (const [index, file] of files.entries()) {
            context.signal.throwIfAborted();
            context.stage?.(`${file.name}, ${index + 1} of ${files.length}`);
            try {
                made.push(await engine([file], o, { ...context, progress: () => undefined }));
            } catch (error) {
                if (!(error instanceof ToolError)) throw error;
                failed.push([file.name, `${error.message}. ${error.detail}`]);
            }
            context.progress(index + 1, files.length);
        }
        const [first] = failed;
        if (!made.length && first)
            throw new ToolError('None of the files could be used', `${first[0]}: ${first[1]}`);
        const results = made.flatMap((one) => one.files);
        const names = numbered(results.map((file) => file.name));
        const warned = made.some((one) => one.tone === 'warning');
        return {
            files: results.map((file, index) => ({ ...file, name: names[index] })),
            base: 'converted-files',
            status: [
                failed.length
                    ? `${made.length} of ${files.length} files converted`
                    : `${count(files.length, 'file')} converted`,
                count(results.length, 'result'),
            ],
            tone: failed.length || warned ? 'warning' : 'success',
            sections: failed.length ? [{ title: 'Left out', facts: failed }] : [],
        };
    };

console.assert(
    numbered(['a.pdf', 'b.pdf', 'a.pdf']).join() === 'a.pdf,b.pdf,a (2).pdf',
    'results with the same name get a number',
);
