import type { BatchSource } from '@/lib/batch-look';

export function chooseImage(): Promise<BatchSource | 'unreadable' | undefined> {
    return new Promise((resolve) => {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = 'image/*';
        input.addEventListener('cancel', () => resolve(undefined));
        input.addEventListener('change', () => {
            const file = input.files?.[0];
            if (!file) return resolve(undefined);
            createImageBitmap(file)
                .then((bitmap) => {
                    const size = { width: bitmap.width, height: bitmap.height };
                    bitmap.close();
                    resolve({
                        name: file.name,
                        ...size,
                        bytes: file.size,
                        url: URL.createObjectURL(file),
                    });
                })
                .catch(() => resolve('unreadable'));
        });
        input.click();
    });
}
