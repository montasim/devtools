import { useEffect, useState } from 'react';

import { CodeBlock } from '@/components/ui/code';
import { t } from '@/lib/language';

type Detector = new (options?: { formats?: string[] }) => {
    detect: (source: HTMLImageElement) => Promise<{ rawValue?: string }[]>;
};

function detectorConstructor() {
    return (window as Window & { BarcodeDetector?: Detector }).BarcodeDetector;
}

export function QrScannerPreview({ file, phone }: { file?: File; phone: boolean }) {
    const [source, setSource] = useState('');
    const [decoded, setDecoded] = useState<string>();
    const [notice, setNotice] = useState('Drop a QR image to scan it on this device.');
    useEffect(() => {
        if (!file) return;
        const url = URL.createObjectURL(file);
        let live = true;
        const read = async () => {
            await Promise.resolve();
            if (!live) return;
            setSource(url);
            setDecoded(undefined);
            setNotice('Reading the QR code…');
            const Constructor = detectorConstructor();
            if (!Constructor) {
                if (live) setNotice('QR scanning is unavailable in this browser.');
                return;
            }
            try {
                const image = new Image();
                image.src = url;
                await image.decode();
                const result = await new Constructor({ formats: ['qr_code'] }).detect(image);
                if (!live) return;
                const value = result.find((item) => item.rawValue)?.rawValue;
                if (value) {
                    setDecoded(value);
                    setNotice('QR code found');
                } else setNotice('No QR code found in this image.');
            } catch {
                if (live) setNotice('This image could not be scanned.');
            }
        };
        void read();
        return () => {
            live = false;
            URL.revokeObjectURL(url);
        };
    }, [file]);
    return (
        <div className="grid max-w-full justify-items-center gap-4 rounded-xl border border-border bg-card p-5 shadow-sm">
            {file && source ? (
                <img
                    src={source}
                    alt={t('QR image to scan')}
                    className={
                        phone
                            ? 'max-h-[260px] max-w-[260px] object-contain'
                            : 'max-h-[420px] max-w-[520px] object-contain'
                    }
                />
            ) : (
                <span className="grid size-48 place-items-center rounded-lg bg-canvas text-center text-sm text-muted-foreground">
                    {t('QR image preview')}
                </span>
            )}
            <span className="text-sm text-muted-foreground">
                {file ? t(notice) : t('Drop a QR image to scan it on this device.')}
            </span>
            {decoded ? <CodeBlock lines={[decoded]} wrap boxed numbered={false} /> : null}
        </div>
    );
}
