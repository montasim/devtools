/** One layer of a CSS shadow as the shadow engine writes it. */
interface ShadowLayer {
    inset: boolean;
    x: number;
    y: number;
    blur: number;
    spread: number;
    rgb: [number, number, number];
    alpha: number;
}

/** Split a shadow list at the commas between layers, not those inside rgb(). */
export const shadowLayers = (css: string) => css.split(/,\s*(?![^()]*\))/).filter(Boolean);

function parseLayer(layer: string): ShadowLayer | undefined {
    const match = layer
        .trim()
        .match(
            /^(inset )?(-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px(?: (-?[\d.]+)px)? rgb\((\d+) (\d+) (\d+) \/ ([\d.]+)%\)$/,
        );
    if (!match) return undefined;
    const [, inset, x, y, blur, spread, r, g, b, alpha] = match;
    return {
        inset: !!inset,
        x: +x,
        y: +y,
        blur: +blur,
        spread: +(spread ?? 0),
        rgb: [+r, +g, +b],
        alpha: +alpha / 100,
    };
}

const round = (value: number) => String(Math.round(value * 1000) / 1000);

/** A Tailwind arbitrary-value class for a box or text shadow. */
export function toTailwind(css: string, text = false) {
    return `${text ? 'text-shadow' : 'shadow'}-[${shadowLayers(css)
        .map((layer) => layer.trim().replace(/\s+/g, '_'))
        .join(',')}]`;
}

/**
 * SwiftUI shadow modifiers, one per layer. SwiftUI shadows have no spread or inset, so those are
 * left out with a comment; radius is half the CSS blur, as SwiftUI measures it.
 */
export function toSwiftUI(css: string) {
    const layers = shadowLayers(css).map(parseLayer);
    if (!layers.length || layers.some((layer) => !layer))
        return '// This shadow has no SwiftUI form';
    const lines = (layers as ShadowLayer[]).map(
        (layer) =>
            `.shadow(color: Color(red: ${round(layer.rgb[0] / 255)}, green: ${round(layer.rgb[1] / 255)}, blue: ${round(layer.rgb[2] / 255)}).opacity(${round(layer.alpha)}), radius: ${round(layer.blur / 2)}, x: ${round(layer.x)}, y: ${round(layer.y)})`,
    );
    const lost = (layers as ShadowLayer[]).some((layer) => layer.inset || layer.spread);
    return (
        (lost ? '// SwiftUI has no inset or spread; those are left out\n' : '') + lines.join('\n')
    );
}

// Self-check: two layers with spread, and a text shadow
{
    const css = '0px 6px 12px 4px rgb(15 23 42 / 12.5%), 0px 12px 24px 8px rgb(15 23 42 / 12.5%)';
    console.assert(
        shadowLayers(css).length === 2 &&
            toTailwind(css) ===
                'shadow-[0px_6px_12px_4px_rgb(15_23_42_/_12.5%),0px_12px_24px_8px_rgb(15_23_42_/_12.5%)]' &&
            toSwiftUI(css).split('\n').length === 3 &&
            toSwiftUI(css).includes('radius: 6, x: 0, y: 6') &&
            toSwiftUI('2px 2px 0px rgb(0 0 0 / 50%)') ===
                '.shadow(color: Color(red: 0, green: 0, blue: 0).opacity(0.5), radius: 0, x: 2, y: 2)',
        'shadow-code',
    );
}
