export interface Point {
    color: string;
    position: number;
}
export interface GradientAsset {
    kind: string;
    angle: number;
    stops: Point[];
    width: number;
    height: number;
}

export function svgDocument(width: number, height: number, body: string) {
    return (
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        width +
        '" height="' +
        height +
        '" viewBox="0 0 ' +
        width +
        ' ' +
        height +
        '">' +
        body +
        '</svg>'
    );
}
const stopList = (stops: Point[]) =>
    stops.map(({ color, position }) => color + ' ' + position + '%').join(', ');
export function gradientCss(kind: string, angle: number, stops: Point[]) {
    const start =
        kind === 'radial' ? 'circle' : kind === 'conic' ? 'from ' + angle + 'deg' : angle + 'deg';
    return kind + '-gradient(' + start + ', ' + stopList(stops) + ')';
}

export function gradientImage(width: number, height: number, angle: number, stops: Point[]) {
    const radians = ((angle - 90) * Math.PI) / 180;
    const x = Math.cos(radians);
    const y = Math.sin(radians);
    const length = (Math.abs(width * x) + Math.abs(height * y)) / 2;
    const coords = [
        width / 2 - length * x,
        height / 2 - length * y,
        width / 2 + length * x,
        height / 2 + length * y,
    ];
    const marks = stops
        .map(
            ({ color, position }) =>
                '<stop offset="' + position + '%" stop-color="' + color + '"/>',
        )
        .join('');
    const gradient =
        '<linearGradient id="gradient" gradientUnits="userSpaceOnUse" ' +
        ['x1', 'y1', 'x2', 'y2'].map((attr, index) => attr + '="' + coords[index] + '"').join(' ') +
        '>' +
        marks +
        '</linearGradient>';
    return svgDocument(
        width,
        height,
        '<defs>' + gradient + '</defs><rect width="100%" height="100%" fill="url(#gradient)"/>',
    );
}

export function mesh(
    width: number,
    height: number,
    colors: string[],
    radius: number,
    inset: number,
) {
    const points = [
        [inset, inset],
        [100 - inset, inset],
        [inset, 100 - inset],
        [100 - inset, 100 - inset],
    ];
    const layers = colors.map(
        (color, index) =>
            'radial-gradient(circle at ' +
            points[index].map((position) => position + '%').join(' ') +
            ', ' +
            color +
            ' 0%, transparent ' +
            radius +
            '%)',
    );
    const base = colors.at(-1);
    const defs = colors
        .map(
            (color, index) =>
                '<radialGradient id="spot' +
                index +
                '" cx="' +
                points[index][0] +
                '%" cy="' +
                points[index][1] +
                '%" r="' +
                radius +
                '%"><stop offset="0" stop-color="' +
                color +
                '"/><stop offset="1" stop-color="' +
                color +
                '" stop-opacity="0"/></radialGradient>',
        )
        .join('');
    const rects = colors
        .map((_, index) => '<rect width="100%" height="100%" fill="url(#spot' + index + ')"/>')
        .reverse()
        .join('');
    return {
        css: [...layers, base].join(', '),
        svg: svgDocument(
            width,
            height,
            '<defs>' +
                defs +
                '</defs><rect width="100%" height="100%" fill="' +
                base +
                '"/>' +
                rects,
        ),
    };
}

export function noise(
    width: number,
    height: number,
    seed: number,
    opacity: number,
    scale: number,
    background: string,
) {
    const frequency = (scale / 100).toFixed(2);
    return svgDocument(
        width,
        height,
        '<defs><filter id="noise"><feTurbulence type="fractalNoise" baseFrequency="' +
            frequency +
            '" numOctaves="3" seed="' +
            seed +
            '" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter></defs>' +
            '<rect width="100%" height="100%" fill="' +
            background +
            '"/><rect width="100%" height="100%" filter="url(#noise)" opacity="' +
            opacity / 100 +
            '"/>',
    );
}

export function pattern(
    width: number,
    height: number,
    kind: string,
    f: string,
    b: string,
    cell: number,
    weight: number,
    angle: number,
) {
    const half = cell / 2;
    const line = Math.min(weight, half);
    let svg: string;
    let css: string;
    let position = '0 0';
    switch (kind) {
        case 'grid':
            svg =
                '<path d="M 0 0 H ' +
                cell +
                ' M 0 0 V ' +
                cell +
                '" fill="none" stroke="' +
                f +
                '" stroke-width="' +
                2 * line +
                '"/>';
            css =
                'linear-gradient(' +
                f +
                ' ' +
                line +
                'px, transparent 0), linear-gradient(90deg, ' +
                f +
                ' ' +
                line +
                'px, transparent 0)';
            break;
        case 'stripes':
            svg = '<rect width="' + line + '" height="' + cell + '" fill="' + f + '"/>';
            css =
                'repeating-linear-gradient(' +
                angle +
                'deg, ' +
                f +
                ' 0 ' +
                line +
                'px, ' +
                b +
                ' ' +
                line +
                'px ' +
                cell +
                'px)';
            break;
        case 'checks':
        case 'diamonds':
            svg =
                '<path d="M0 0H' +
                half +
                'V' +
                half +
                'H0Z M' +
                half +
                ' ' +
                half +
                'H' +
                cell +
                'V' +
                cell +
                'H' +
                half +
                'Z" fill="' +
                f +
                '"/>';
            css =
                'conic-gradient(from ' +
                (kind === 'diamonds' ? 45 : 0) +
                'deg, ' +
                f +
                ' 25%, ' +
                b +
                ' 0 50%, ' +
                f +
                ' 0 75%, ' +
                b +
                ' 0)';
            break;
        case 'waves':
            svg =
                '<path d="M0 ' +
                half +
                ' Q' +
                cell / 4 +
                ' 0 ' +
                half +
                ' ' +
                half +
                ' T' +
                cell +
                ' ' +
                half +
                '" fill="none" stroke="' +
                f +
                '" stroke-width="' +
                line +
                '"/>';
            css =
                'radial-gradient(ellipse at 50% 100%, transparent 58%, ' +
                f +
                ' 61% 66%, transparent 69%), ' +
                'radial-gradient(ellipse at 50% 0%, transparent 58%, ' +
                f +
                ' 61% 66%, transparent 69%)';
            position += ', ' + half + 'px ' + half + 'px';
            break;
        default:
            svg = '<circle cx="' + half + '" cy="' + half + '" r="' + line + '" fill="' + f + '"/>';
            css =
                'radial-gradient(circle, ' +
                f +
                ' ' +
                line +
                'px, transparent ' +
                (line + 0.5) +
                'px)';
    }
    const size = kind === 'stripes' ? 'auto' : cell + 'px ' + cell + 'px';
    const rotation = kind === 'stripes' ? angle - 90 : kind === 'diamonds' ? 45 : 0;
    const image = svgDocument(
        width,
        height,
        '<defs><pattern id="tile" width="' +
            cell +
            '" height="' +
            cell +
            '" patternUnits="userSpaceOnUse" patternTransform="rotate(' +
            rotation +
            ')">' +
            svg +
            '</pattern></defs>' +
            '<rect width="100%" height="100%" fill="' +
            b +
            '"/><rect width="100%" height="100%" fill="url(#tile)"/>',
    );
    return { image, css, size, position };
}

// Full-severity Machado color-deficiency matrices in linear sRGB.
const MATRICES: Record<string, number[]> = {
    protanopia: [
        0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998,
    ],
    deuteranopia: [
        0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881,
    ],
    tritanopia: [
        1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039,
    ],
    achromatopsia: Array.from({ length: 3 }, () => [0.2126, 0.7152, 0.0722]).flat(),
};
const linear = (x: number) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4);
export const LUMINANCE = Array.from({ length: 256 }, (_, index) => linear(index / 255));
const gamma = (x: number) =>
    Math.round(
        255 * Math.min(1, Math.max(0, x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055)),
    );

export function simulate(vision: string, strength: number) {
    const m = MATRICES[vision];
    const t = strength / 100;
    return (r: number, g: number, b: number) => {
        const x = LUMINANCE[r],
            y = LUMINANCE[g],
            z = LUMINANCE[b];
        return [
            gamma(x * (1 - t) + t * (m[0] * x + m[1] * y + m[2] * z)),
            gamma(y * (1 - t) + t * (m[3] * x + m[4] * y + m[5] * z)),
            gamma(z * (1 - t) + t * (m[6] * x + m[7] * y + m[8] * z)),
        ];
    };
}
