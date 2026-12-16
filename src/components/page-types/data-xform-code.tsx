import { AesResult } from '@/components/page-types/aes-result';
import { CodeBlock, CodeSurface } from '@/components/ui/code';
import { useConversion } from '@/hooks/use-conversion';

export function DataXformCode({ side }: { side: 'from' | 'to' }) {
    const result = useConversion();
    if (!result) return null;
    if (side === 'to' && result.secret) return <AesResult secret={result.secret} />;
    return (
        <CodeSurface>
            <CodeBlock lines={side === 'from' ? result.from : result.to} wrap={result.wrap} />
        </CodeSurface>
    );
}
