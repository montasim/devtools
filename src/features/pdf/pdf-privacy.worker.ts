import { processPdfPrivacy, type PdfPrivacyOptions, type PdfPrivacyTask } from './pdf-privacy';

self.onmessage = async ({
    data,
}: MessageEvent<{ task: PdfPrivacyTask; bytes: Uint8Array; options: PdfPrivacyOptions }>) => {
    try {
        const bytes = await processPdfPrivacy(data.task, data.bytes, data.options);
        const buffer = Uint8Array.from(bytes).buffer;
        self.postMessage({ buffer }, { transfer: [buffer] });
    } catch (error) {
        self.postMessage({ error: (error as Error).message });
    }
};
