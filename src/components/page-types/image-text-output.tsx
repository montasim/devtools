import { CodeBlock } from '@/components/ui/code';
import { useImageText } from '@/hooks/use-image-text';

export function ImageTextOutput({ mode }: { mode: 'ascii' | 'base64' }) {
    return <CodeBlock lines={useImageText(mode).lines} />;
}
