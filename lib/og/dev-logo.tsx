/**
 * DevTools mark: a rounded tile in the brand color with a white `>_` prompt.
 * `color` fills the tile (defaults to currentColor, e.g. `text-primary`),
 * `glyphColor` draws the prompt.
 */
export function DevLogo({
    size = 120,
    color = 'currentColor',
    glyphColor = '#ffffff',
    className,
    animated = false,
    ...svgProps
}: {
    size?: number;
    color?: string;
    glyphColor?: string;
    className?: string;
    animated?: boolean;
} & Omit<React.SVGProps<SVGSVGElement>, 'viewBox' | 'fill'>) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 32 32"
            fill="none"
            width={className ? undefined : size}
            height={className ? undefined : size}
            className={className}
            {...svgProps}
        >
            <rect width="32" height="32" rx="8" fill={color} />
            <path
                d="m9 10.5 5.5 5.5L9 21.5"
                stroke={glyphColor}
                strokeWidth="2.6"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            <path
                d="M17.5 21.5H23"
                stroke={glyphColor}
                strokeWidth="2.6"
                strokeLinecap="round"
                className={animated ? 'animate-[blink_1s_step-end_infinite]' : undefined}
            />
        </svg>
    );
}
