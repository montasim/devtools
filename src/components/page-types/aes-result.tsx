import { CodeBlock, CodeSurface } from '@/components/ui/code';
import { useAesText } from '@/hooks/use-aes-text';
import type { Conversion } from '@/lib/data-convert';

export function AesResult({ secret }: { secret: NonNullable<Conversion['secret']> }) {
    const lines = useAesText(secret);
    return (
        <CodeSurface>
            <CodeBlock lines={lines ?? ['']} wrap />
        </CodeSurface>
    );
}
