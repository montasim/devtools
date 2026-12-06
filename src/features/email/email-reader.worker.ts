import { readMessage } from './email-reader';

self.onmessage = async ({ data }: MessageEvent<{ bytes: ArrayBuffer; name: string }>) => {
    try {
        const mail = await readMessage(data.bytes, data.name);
        self.postMessage({ mail }, { transfer: mail.attachments.map(({ bytes }) => bytes.buffer) });
    } catch (cause) {
        self.postMessage({
            error: cause instanceof Error ? cause.message : 'Could not read this email.',
        });
    }
};
