import { useConversion } from '@/hooks/use-conversion';

export function DataXformTitle({ side, fallback }: { side: 'from' | 'to'; fallback: string }) {
    const result = useConversion();
    return (side === 'from' ? result?.input : result?.output) ?? fallback;
}
