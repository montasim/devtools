import type { PDFRef as PdfReference } from 'pdf-lib';

export const PDF_PRIVACY_TASKS = [
    'pdf-metadata',
    'pdf-unlock',
    'pdf-protect',
    'pdf-change-password',
    'pdf-restrict',
] as const;
export type PdfPrivacyTask = (typeof PDF_PRIVACY_TASKS)[number];
export interface PdfPrivacyOptions {
    currentPassword: string;
    newPassword: string;
    ownerPassword: string;
    copy: boolean;
    edit: boolean;
    print: boolean;
}

export async function processPdfPrivacy(
    task: PdfPrivacyTask,
    bytes: Uint8Array,
    options: PdfPrivacyOptions,
) {
    const [qpdf, { default: wasmUrl }] = await Promise.all([
        import('@arshad-shah/qpdf-wasm'),
        import('@arshad-shah/qpdf-wasm/qpdf.wasm?url'),
    ]);
    qpdf.configure({ wasmUrl: new URL(wasmUrl, self.location.href) });
    const existing = async () => (await qpdf.decrypt(bytes, options.currentPassword)).bytes;
    try {
        if (task === 'pdf-unlock') return await existing();
        if (task === 'pdf-metadata') {
            const { PDFDict, PDFDocument, PDFName, PDFRef, PDFStream } = await import('pdf-lib');
            const doc = await PDFDocument.load(await existing(), { updateMetadata: false });
            const info = doc.context.trailerInfo.Info;
            if (info instanceof PDFRef) doc.context.delete(info);
            delete doc.context.trailerInfo.Info;
            const metadata = PDFName.of('Metadata');
            const retired = new Set<PdfReference>();
            for (const [ref, object] of doc.context.enumerateIndirectObjects()) {
                const dict = object instanceof PDFStream ? object.dict : object;
                if (!(dict instanceof PDFDict)) continue;
                const value = dict.get(metadata);
                if (value instanceof PDFRef) retired.add(value);
                if (dict.get(PDFName.of('Type')) === metadata) retired.add(ref);
                dict.delete(metadata);
            }
            for (const ref of retired) doc.context.delete(ref);
            return await doc.save();
        }
        const password = task === 'pdf-restrict' ? '' : options.newPassword;
        if (task !== 'pdf-restrict' && !password) throw new Error('Enter a new open password.');
        if (task === 'pdf-restrict' && !options.ownerPassword)
            throw new Error('Enter an owner password.');
        if (
            [options.currentPassword, password, options.ownerPassword].some((value) =>
                value.includes('\0'),
            )
        )
            throw new Error('Passwords cannot contain a null character.');
        const owner =
            options.ownerPassword ||
            (options.copy && options.edit && options.print ? password : crypto.randomUUID());
        if (owner === password && (!options.copy || !options.edit || !options.print))
            throw new Error('Use a different owner password when restricting permissions.');
        return (
            await qpdf.encrypt(await existing(), {
                userPassword: password,
                ownerPassword: owner,
                permissions: {
                    extract: options.copy,
                    modify: options.edit ? 'all' : 'none',
                    print: options.print ? 'full' : 'none',
                },
            })
        ).bytes;
    } catch (error) {
        if (error instanceof qpdf.QpdfError) {
            throw new Error(
                error.code === 'WRONG_PASSWORD'
                    ? 'The current PDF password is missing or incorrect.'
                    : 'The PDF could not be processed. Check that it opens in a PDF reader.',
            );
        }
        throw error;
    }
}
