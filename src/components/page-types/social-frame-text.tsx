import { useToolValues } from '@/hooks/use-tool-values';
import { socialFrame } from '@/lib/social-look';

export function SocialFrameText({
    part,
    pixels,
    platform,
    note,
}: {
    part: 'pixels' | 'platform' | 'note';
    pixels: string;
    platform: string;
    note: string;
}) {
    const ctx = useToolValues();
    const frame = ctx ? socialFrame(ctx.fields, ctx.values) : undefined;
    if (part === 'pixels') return <>{frame?.pixels ?? pixels}</>;
    if (part === 'platform') return <>{frame?.platform ?? platform}</>;
    if (frame?.safe === undefined) return <>{note}</>;
    return <>{frame.safe ? 'Safe area shown' : 'Safe area hidden'}</>;
}
