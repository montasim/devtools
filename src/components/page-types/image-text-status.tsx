import { StatusNote } from '@/components/ui/code';
import { useImageText } from '@/hooks/use-image-text';

export function ImageTextStatus({ mode }: { mode: 'ascii' | 'base64' }) {
    return <StatusNote>{useImageText(mode).status}</StatusNote>;
}
