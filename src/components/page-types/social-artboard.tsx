import { Artboard, ArtboardHeading, ArtboardText } from '@/components/ui/social';
import { useToolValues } from '@/hooks/use-tool-values';
import type { WorkspaceSize } from '@/hooks/use-workspace-size';
import { socialFrame } from '@/lib/social-look';

export function SocialArtboard({
    size,
    heading,
    text,
    pixels,
}: {
    size: WorkspaceSize;
    heading: string;
    text: string;
    pixels: string;
}) {
    const ctx = useToolValues();
    const typed = (key: string) => {
        const value = ctx?.values[key];
        return typeof value === 'string' && value ? value : undefined;
    };
    const title = typed('title') ?? heading;
    const secondary = typed('secondary') ?? text;
    const shown = (ctx ? socialFrame(ctx.fields, ctx.values).pixels : undefined) ?? pixels;
    return (
        <Artboard size={size} ratio={shown.replace(' × ', ' / ')}>
            {title ? (
                <ArtboardHeading size={size === 'phone' ? 'sm' : 'lg'}>{title}</ArtboardHeading>
            ) : null}
            {secondary ? <ArtboardText>{secondary}</ArtboardText> : null}
        </Artboard>
    );
}
