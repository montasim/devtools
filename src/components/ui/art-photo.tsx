import type { ReactNode } from 'react';

import {
    ArtArrow,
    ArtCheck,
    ArtFrame,
    ArtLines,
    ArtMosaic,
    ArtPill,
    ArtPicture,
    ArtSheet,
    ArtText,
    INK,
} from '@/components/ui/art-parts';

const PW = 132;
const PH = 84;
const PX = (208 - PW) / 2;
const PY = 12;

const FILTERS: Record<string, ReactNode> = {
    grayscale: <feColorMatrix type="saturate" values="0" />,
    sepia: (
        <feColorMatrix
            type="matrix"
            values=".39 .77 .19 0 0 .35 .69 .17 0 0 .27 .53 .13 0 0 0 0 0 1 0"
        />
    ),
    invert: (
        <feComponentTransfer>
            <feFuncR type="table" tableValues="1 0" />
            <feFuncG type="table" tableValues="1 0" />
            <feFuncB type="table" tableValues="1 0" />
        </feComponentTransfer>
    ),
    duotone: (
        <>
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
                <feFuncR type="table" tableValues=".16 .98" />
                <feFuncG type="table" tableValues=".1 .45" />
                <feFuncB type="table" tableValues=".42 .62" />
            </feComponentTransfer>
        </>
    ),
    posterize: (
        <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0 .5 1" />
            <feFuncG type="discrete" tableValues="0 .5 1" />
            <feFuncB type="discrete" tableValues="0 .5 1" />
        </feComponentTransfer>
    ),
    threshold: (
        <>
            <feColorMatrix type="saturate" values="0" />
            <feComponentTransfer>
                <feFuncR type="discrete" tableValues="0 1" />
                <feFuncG type="discrete" tableValues="0 1" />
                <feFuncB type="discrete" tableValues="0 1" />
            </feComponentTransfer>
        </>
    ),
    emboss: (
        <>
            <feColorMatrix type="saturate" values="0" />
            <feConvolveMatrix order="3" kernelMatrix="-2 -1 0 -1 1 1 0 1 2" />
        </>
    ),
    edges: (
        <>
            <feColorMatrix type="saturate" values="0" />
            <feConvolveMatrix
                order="3"
                kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1"
                preserveAlpha="true"
            />
            <feComponentTransfer>
                <feFuncR type="linear" slope="3" />
                <feFuncG type="linear" slope="3" />
                <feFuncB type="linear" slope="3" />
            </feComponentTransfer>
        </>
    ),
    sketch: (
        <>
            <feColorMatrix type="saturate" values="0" />
            <feConvolveMatrix
                order="3"
                kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1"
                preserveAlpha="true"
            />
            <feComponentTransfer>
                <feFuncR type="linear" slope="-4" intercept="1" />
                <feFuncG type="linear" slope="-4" intercept="1" />
                <feFuncB type="linear" slope="-4" intercept="1" />
            </feComponentTransfer>
        </>
    ),
    colorize: (
        <>
            <feColorMatrix type="saturate" values="0" />
            <feColorMatrix type="matrix" values="1 0 0 0 .18 0 .55 0 0 0 0 0 .8 0 .1 0 0 0 1 0" />
        </>
    ),
    blur: <feGaussianBlur stdDeviation="2.4" />,
    gamma: (
        <feComponentTransfer>
            <feFuncR type="gamma" amplitude="1" exponent=".45" />
            <feFuncG type="gamma" amplitude="1" exponent=".45" />
            <feFuncB type="gamma" amplitude="1" exponent=".45" />
        </feComponentTransfer>
    ),
    hue: <feColorMatrix type="hueRotate" values="150" />,
    solarize: (
        <feComponentTransfer>
            <feFuncR type="table" tableValues="0 1 0" />
            <feFuncG type="table" tableValues="0 1 0" />
            <feFuncB type="table" tableValues="0 1 0" />
        </feComponentTransfer>
    ),
    vision: (
        <feColorMatrix type="matrix" values=".57 .43 0 0 0 .56 .44 0 0 0 0 .24 .76 0 0 0 0 0 1 0" />
    ),
    grain: (
        <>
            <feTurbulence type="fractalNoise" baseFrequency="1.4" numOctaves="1" result="noise" />
            <feColorMatrix in="noise" type="saturate" values="0" result="mono" />
            <feBlend in="SourceGraphic" in2="mono" mode="multiply" />
        </>
    ),
    halftone: <feColorMatrix type="saturate" values="0" />,
};

const SPLIT = new Set(Object.keys(FILTERS).concat(['pixelate', 'sharpen', 'vignette']));

function Filter({ uid, fx }: { uid: string; fx: string }) {
    return (
        <filter
            id={`${uid}-fx`}
            x="0"
            y="0"
            width="100%"
            height="100%"
            colorInterpolationFilters="sRGB"
        >
            {FILTERS[fx]}
        </filter>
    );
}

function Divider({ x }: { x: number }) {
    return (
        <g data-move="sweep">
            <rect x={x - 1} y={PY} width={2} height={PH} fill={INK.white} />
            <circle cx={x} cy={PY + PH / 2} r={7} fill={INK.white} stroke="rgb(0 0 0 / .12)" />
            <path
                d={`M${x - 3} ${PY + PH / 2 - 2.5} l-2 2.5 l2 2.5 M${x + 3} ${PY + PH / 2 - 2.5} l2 2.5 l-2 2.5`}
                fill="none"
                stroke={INK.night}
                strokeWidth={1.2}
                strokeLinecap="round"
            />
        </g>
    );
}

function Halftone({ w, h }: { w: number; h: number }) {
    const step = 6;
    const dots = [];
    for (let y = step / 2; y < h; y += step) {
        for (let x = step / 2; x < w; x += step) {
            const r = 0.6 + 2.2 * (y / h);
            dots.push(<circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill={INK.night} />);
        }
    }
    return (
        <g>
            <rect width={w} height={h} fill="#f6f1e7" />
            {dots}
        </g>
    );
}

function SplitPhoto({ uid, fx }: { uid: string; fx: string }) {
    const half = PW / 2;
    const after =
        fx === 'pixelate' ? (
            <ArtMosaic w={PW} h={PH} cells={14} />
        ) : fx === 'halftone' ? (
            <Halftone w={PW} h={PH} />
        ) : fx === 'sharpen' ? (
            <ArtPicture uid={`${uid}-b`} w={PW} h={PH} />
        ) : (
            <g filter={FILTERS[fx] ? `url(#${uid}-fx)` : undefined}>
                <ArtPicture uid={`${uid}-b`} w={PW} h={PH} />
            </g>
        );
    return (
        <g>
            <defs>
                <Filter uid={uid} fx={fx} />
                <clipPath id={`${uid}-half`}>
                    <rect data-move="sweep" x={half} y={0} width={half} height={PH * 2} />
                </clipPath>
                <filter id={`${uid}-soft`} x="0" y="0" width="100%" height="100%">
                    <feGaussianBlur stdDeviation="1.8" />
                </filter>
                <radialGradient id={`${uid}-vig`} cx=".5" cy=".5" r=".75">
                    <stop offset=".45" stopColor="#000" stopOpacity="0" />
                    <stop offset="1" stopColor="#000" stopOpacity=".75" />
                </radialGradient>
            </defs>
            <ArtFrame uid={uid} x={PX} y={PY} w={PW} h={PH}>
                <g filter={fx === 'sharpen' ? `url(#${uid}-soft)` : undefined}>
                    <ArtPicture uid={`${uid}-a`} w={PW} h={PH} />
                </g>
                <g clipPath={`url(#${uid}-half)`}>
                    {after}
                    {fx === 'vignette' ? (
                        <rect width={PW} height={PH} fill={`url(#${uid}-vig)`} />
                    ) : null}
                </g>
            </ArtFrame>
            <Divider x={PX + half} />
        </g>
    );
}

function Corner({ x, y, dx, dy }: { x: number; y: number; dx: number; dy: number }) {
    return (
        <path
            d={`M${x} ${y + dy * 9} V${y} H${x + dx * 9}`}
            fill="none"
            stroke={INK.white}
            strokeWidth={3}
            strokeLinecap="round"
        />
    );
}

function Photo({
    uid,
    person = false,
    children,
}: {
    uid: string;
    person?: boolean;
    children?: ReactNode;
}) {
    return (
        <ArtFrame uid={uid} x={PX} y={PY} w={PW} h={PH}>
            <ArtPicture uid={uid} w={PW} h={PH} person={person} />
            {children}
        </ArtFrame>
    );
}

function Checker({ uid, w, h }: { uid: string; w: number; h: number }) {
    return (
        <g>
            <defs>
                <pattern id={`${uid}-chk`} width="10" height="10" patternUnits="userSpaceOnUse">
                    <rect width="10" height="10" fill="#ffffff" />
                    <rect width="5" height="5" fill="#e3e8ee" />
                    <rect x="5" y="5" width="5" height="5" fill="#e3e8ee" />
                </pattern>
            </defs>
            <rect width={w} height={h} fill={`url(#${uid}-chk)`} />
        </g>
    );
}

function Person({ w, h }: { w: number; h: number }) {
    return (
        <g>
            <path
                d={`M${w * 0.24} ${h} C${w * 0.26} ${h * 0.68} ${w * 0.74} ${h * 0.68} ${w * 0.76} ${h} Z`}
                fill="#5b5bd6"
            />
            <ellipse cx={w * 0.5} cy={h * 0.42} rx={h * 0.15} ry={h * 0.17} fill="#f1b48c" />
            <path
                d={`M${w * 0.5 - h * 0.16} ${h * 0.38} C${w * 0.5 - h * 0.14} ${h * 0.18} ${w * 0.5 + h * 0.14} ${h * 0.18} ${w * 0.5 + h * 0.16} ${h * 0.38} C${w * 0.5 + h * 0.08} ${h * 0.3} ${w * 0.5 - h * 0.08} ${h * 0.3} ${w * 0.5 - h * 0.16} ${h * 0.38} Z`}
                fill="#3b2a24"
            />
        </g>
    );
}

const BACKDROPS: Record<string, string> = { solid: '#f5b83d', white: '#ffffff', green: '#22c55e' };

function Cutout({ uid, a }: { uid: string; a: string }) {
    const half = PW / 2;
    return (
        <g>
            <defs>
                <clipPath id={`${uid}-half`}>
                    <rect data-move="sweep" x={half} y={0} width={half} height={PH * 2} />
                </clipPath>
            </defs>
            <ArtFrame uid={uid} x={PX} y={PY} w={PW} h={PH}>
                {BACKDROPS[a] ? (
                    <rect width={PW} height={PH} fill={BACKDROPS[a]} />
                ) : (
                    <ArtPicture uid={`${uid}-a`} w={PW} h={PH} />
                )}
                <g clipPath={`url(#${uid}-half)`}>
                    <Checker uid={uid} w={PW} h={PH} />
                </g>
                <Person w={PW} h={PH} />
            </ArtFrame>
            <Divider x={PX + half} />
        </g>
    );
}

function Sliders() {
    return (
        <g>
            <ArtSheet x={150} y={30} w={50} h={56} r={8} />
            {[0, 1, 2].map((row) => (
                <g key={row}>
                    <rect
                        x={157}
                        y={43 + row * 14}
                        width={36}
                        height={3}
                        rx={1.5}
                        fill={INK.line}
                    />
                    <rect
                        x={157}
                        y={43 + row * 14}
                        width={[22, 12, 28][row]}
                        height={3}
                        rx={1.5}
                        fill={INK.hue}
                    />
                    <circle
                        data-move={row === 1 ? 'right' : 'left'}
                        cx={157 + [22, 12, 28][row]}
                        cy={44.5 + row * 14}
                        r={3.6}
                        fill={INK.white}
                        stroke={INK.hue}
                        strokeWidth={1.5}
                    />
                </g>
            ))}
        </g>
    );
}

export function PhotoArt({ uid, fx, a }: { uid: string; fx: string; a: string }) {
    if (SPLIT.has(fx)) return <SplitPhoto uid={uid} fx={fx} />;
    switch (fx) {
        case 'crop':
            return (
                <Photo uid={uid}>
                    <g data-move="tighten">
                        <path
                            d={`M-80 -80 H${PW + 80} V${PH + 80} H-80 Z M28 14 V70 H104 V14 Z`}
                            fill="rgb(10 14 20 / .55)"
                            fillRule="evenodd"
                        />
                        <rect
                            x={28}
                            y={14}
                            width={76}
                            height={56}
                            fill="none"
                            stroke={INK.white}
                            strokeOpacity={0.7}
                        />
                        <path
                            d="M53.3 14 V70 M78.6 14 V70 M28 32.7 H104 M28 51.3 H104"
                            stroke={INK.white}
                            strokeOpacity={0.35}
                        />
                        <Corner x={28} y={14} dx={1} dy={1} />
                        <Corner x={104} y={14} dx={-1} dy={1} />
                        <Corner x={28} y={70} dx={1} dy={-1} />
                        <Corner x={104} y={70} dx={-1} dy={-1} />
                    </g>
                </Photo>
            );
        case 'rotate':
            return (
                <g>
                    <rect
                        x={PX + 8}
                        y={PY + 6}
                        width={PW - 16}
                        height={PH - 12}
                        rx={6}
                        fill="none"
                        stroke={INK.line}
                        strokeDasharray="4 3"
                    />
                    <g data-move="turn">
                        <g transform={`rotate(-12 104 54)`}>
                            <ArtFrame uid={uid} x={PX + 14} y={PY + 10} w={PW - 28} h={PH - 20}>
                                <ArtPicture uid={uid} w={PW - 28} h={PH - 20} />
                            </ArtFrame>
                        </g>
                    </g>
                    <ArtArrow x1={170} y1={70} x2={164} y2={22} bend={-14} />
                </g>
            );
        case 'flip':
            return (
                <g>
                    <ArtFrame uid={`${uid}-l`} x={22} y={22} w={76} h={60}>
                        <ArtPicture uid={`${uid}-l`} w={76} h={60} />
                    </ArtFrame>
                    <g data-move="mirror">
                        <g transform="translate(208 0) scale(-1 1)">
                            <ArtFrame uid={`${uid}-r`} x={22} y={22} w={76} h={60}>
                                <ArtPicture uid={`${uid}-r`} w={76} h={60} />
                            </ArtFrame>
                        </g>
                    </g>
                    <path
                        d="M104 12 V96"
                        stroke={INK.hue}
                        strokeWidth={1.5}
                        strokeDasharray="4 3"
                    />
                    <ArtArrow x1={84} y1={14} x2={124} y2={14} bend={8} />
                </g>
            );
        case 'resize':
        case 'upscale':
            return (
                <g>
                    <ArtFrame uid={`${uid}-s`} x={24} y={52} w={44} h={30}>
                        {fx === 'upscale' ? (
                            <ArtMosaic w={44} h={30} cells={8} />
                        ) : (
                            <ArtPicture uid={`${uid}-s`} w={44} h={30} />
                        )}
                    </ArtFrame>
                    <g data-move="grow">
                        <ArtFrame uid={uid} x={94} y={14} w={92} h={70}>
                            <ArtPicture uid={uid} w={92} h={70} />
                        </ArtFrame>
                    </g>
                    <ArtArrow x1={62} y1={46} x2={88} y2={26} />
                    {fx === 'upscale' ? <ArtPill cx={170} cy={76} text="2×" /> : null}
                </g>
            );
        case 'measure':
            return (
                <g>
                    <ArtFrame uid={uid} x={50} y={12} w={108} h={68}>
                        <ArtPicture uid={uid} w={108} h={68} />
                    </ArtFrame>
                    <path
                        data-move="draw-x"
                        d="M50 92 H158 M50 88 V96 M158 88 V96"
                        stroke={INK.hue}
                        strokeWidth={1.4}
                    />
                    <path
                        data-move="draw-y"
                        d="M170 12 V80 M166 12 H174 M166 80 H174"
                        stroke={INK.hue}
                        strokeWidth={1.4}
                    />
                    <ArtPill cx={104} cy={92} text="1920" mono size={7.5} />
                    <ArtText x={186} y={46} size={7.5} mono>
                        1080
                    </ArtText>
                </g>
            );
        case 'info':
        case 'clean':
            return (
                <g>
                    <ArtFrame uid={uid} x={20} y={14} w={104} h={74}>
                        <ArtPicture uid={uid} w={104} h={74} />
                    </ArtFrame>
                    <g data-move="slide">
                        <ArtSheet x={108} y={30} w={80} h={62} />
                        <ArtPill cx={130} cy={42} text="EXIF" size={7} />
                        {[0, 1, 2].map((row) => (
                            <g key={row} opacity={fx === 'clean' ? 0.35 : 1}>
                                <ArtLines x={116} y={55 + row * 10} w={64} rows={[0.4]} h={3} />
                                <ArtLines
                                    x={146}
                                    y={55 + row * 10}
                                    w={64}
                                    rows={[0.4]}
                                    h={3}
                                    fill={INK.hue}
                                />
                            </g>
                        ))}
                    </g>
                    {fx === 'clean' ? (
                        <g>
                            <path
                                data-move="draw-x"
                                d="M114 52 L182 82"
                                stroke={INK.red}
                                strokeWidth={2}
                                strokeLinecap="round"
                            />
                            <ArtCheck cx={186} cy={32} />
                        </g>
                    ) : (
                        <g>
                            <circle
                                cx={171}
                                cy={42}
                                r={6}
                                fill="none"
                                stroke={INK.hue}
                                strokeWidth={1.4}
                            />
                            <path
                                d="M171 40 V45 M171 38.5 V38.6"
                                stroke={INK.hue}
                                strokeWidth={1.6}
                                strokeLinecap="round"
                            />
                        </g>
                    )}
                </g>
            );
        case 'pixel-region':
        case 'redact':
        case 'faces':
            return (
                <Photo uid={uid} person={fx === 'faces'}>
                    {fx === 'faces' ? (
                        <g>
                            <defs>
                                <clipPath id={`${uid}-face`}>
                                    <circle cx={PW / 2} cy={PH * 0.4} r={17} />
                                </clipPath>
                            </defs>
                            <g clipPath={`url(#${uid}-face)`}>
                                <g transform={`translate(${PW / 2 - 17} ${PH * 0.4 - 17})`}>
                                    <ArtMosaic w={34} h={34} cells={5} person />
                                </g>
                            </g>
                            <circle
                                cx={PW / 2}
                                cy={PH * 0.4}
                                r={18}
                                fill="none"
                                stroke={INK.white}
                                strokeWidth={2}
                                strokeDasharray="4 3"
                            />
                        </g>
                    ) : fx === 'redact' ? (
                        <g data-move="type">
                            <rect x={30} y={30} width={72} height={14} rx={3} fill={INK.night} />
                            <rect x={44} y={50} width={44} height={10} rx={3} fill={INK.night} />
                        </g>
                    ) : (
                        <g>
                            <g transform="translate(40 18)">
                                <ArtMosaic w={52} h={40} cells={7} />
                            </g>
                            <rect
                                x={40}
                                y={18}
                                width={52}
                                height={40}
                                fill="none"
                                stroke={INK.white}
                                strokeWidth={2}
                                strokeDasharray="4 3"
                            />
                        </g>
                    )}
                </Photo>
            );
        case 'palette':
            return (
                <g>
                    <ArtFrame uid={uid} x={30} y={10} w={148} h={60}>
                        <ArtPicture uid={uid} w={148} h={60} />
                    </ArtFrame>
                    <g data-move="deal">
                        {['#8cc8ff', '#ffbd3a', '#6cc489', '#2e9a60', '#e4f3ff'].map(
                            (color, index) => (
                                <g key={color}>
                                    <rect
                                        x={30 + index * 30.5}
                                        y={78}
                                        width={26}
                                        height={20}
                                        rx={6}
                                        fill={color}
                                        stroke="rgb(0 0 0 / .08)"
                                    />
                                </g>
                            ),
                        )}
                    </g>
                </g>
            );
        case 'compare':
            return (
                <g>
                    <g data-move="right">
                        <ArtFrame uid={`${uid}-a`} x={18} y={18} w={80} h={64}>
                            <ArtPicture uid={`${uid}-a`} w={80} h={64} />
                        </ArtFrame>
                    </g>
                    <g data-move="left">
                        <defs>
                            <filter id={`${uid}-alt`}>
                                <feColorMatrix type="hueRotate" values="40" />
                            </filter>
                        </defs>
                        <g filter={`url(#${uid}-alt)`}>
                            <ArtFrame uid={`${uid}-b`} x={110} y={18} w={80} h={64}>
                                <ArtPicture uid={`${uid}-b`} w={80} h={64} />
                            </ArtFrame>
                        </g>
                    </g>
                    <g data-move="pop">
                        <circle cx={104} cy={50} r={10} fill={INK.hue} />
                        <ArtText x={104} y={50} fill={INK.white} size={12}>
                            ≠
                        </ArtText>
                    </g>
                </g>
            );
        case 'watermark':
            return (
                <Photo uid={uid}>
                    <g data-move="drift">
                        {[0, 1, 2].map((row) => (
                            <text
                                key={row}
                                x={-10 + row * 20}
                                y={30 + row * 24}
                                fontSize={13}
                                fontWeight={800}
                                fill="#ffffff"
                                opacity={0.75}
                                transform={`rotate(-18 ${PW / 2} ${PH / 2})`}
                                style={{ fontFamily: 'var(--font-sans)' }}
                            >
                                © DRAFT © DRAFT
                            </text>
                        ))}
                    </g>
                </Photo>
            );
        case 'filters':
        case 'effects':
            return (
                <g>
                    <defs>
                        <filter id={`${uid}-f1`}>{FILTERS.sepia}</filter>
                        <filter id={`${uid}-f2`}>{FILTERS.grayscale}</filter>
                        <filter id={`${uid}-f3`}>{FILTERS.hue}</filter>
                    </defs>
                    {[0, 1, 2].map((index) => (
                        <g key={index} data-move={['fan-l', 'lift', 'fan-r'][index]}>
                            <g
                                filter={`url(#${uid}-f${index + 1})`}
                                transform={`rotate(${(index - 1) * 8} ${54 + index * 50} 54)`}
                            >
                                <ArtFrame
                                    uid={`${uid}-${index}`}
                                    x={24 + index * 50}
                                    y={28}
                                    w={60}
                                    h={50}
                                >
                                    <ArtPicture uid={`${uid}-${index}`} w={60} h={50} />
                                </ArtFrame>
                            </g>
                        </g>
                    ))}
                    {fx === 'effects' ? (
                        <path
                            d="M178 16 l3 7 l7 3 l-7 3 l-3 7 l-3 -7 l-7 -3 l7 -3 Z"
                            fill={INK.hue}
                        />
                    ) : null}
                </g>
            );
        case 'frame':
            return (
                <g>
                    <ArtSheet x={52} y={6} w={104} h={96} r={4} fill="#fffdf8" />
                    <g data-move="tighten">
                        <ArtFrame uid={uid} x={60} y={14} w={88} h={66} r={2} lift={false}>
                            <ArtPicture uid={uid} w={88} h={66} />
                        </ArtFrame>
                    </g>
                    <ArtLines x={78} y={88} w={52} rows={[1]} fill={INK.line} />
                </g>
            );
        case 'rounded':
            return (
                <g>
                    <rect
                        x={PX}
                        y={PY}
                        width={PW}
                        height={PH}
                        rx={4}
                        fill="none"
                        stroke={INK.line}
                        strokeDasharray="4 3"
                    />
                    <g data-move="grow">
                        <ArtFrame uid={uid} x={PX} y={PY} w={PW} h={PH} r={24}>
                            <ArtPicture uid={uid} w={PW} h={PH} />
                        </ArtFrame>
                    </g>
                    <path
                        d={`M${PX + PW + 6} ${PY + 24} A24 24 0 0 0 ${PX + PW - 24} ${PY - 6}`}
                        fill="none"
                        stroke={INK.hue}
                        strokeWidth={1.6}
                    />
                    <ArtPill cx={PX + PW + 4} cy={PY + 2} text="24" size={7.5} />
                </g>
            );
        case 'circle':
            return (
                <g>
                    <rect
                        x={62}
                        y={12}
                        width={84}
                        height={84}
                        rx={6}
                        fill="none"
                        stroke={INK.line}
                        strokeDasharray="4 3"
                    />
                    <g data-move="grow">
                        <ArtFrame uid={uid} x={62} y={12} w={84} h={84} r={42}>
                            <ArtPicture uid={uid} w={84} h={84} person />
                        </ArtFrame>
                    </g>
                </g>
            );
        case 'cutout':
            return <Cutout uid={uid} a={a} />;
        case 'portrait':
            return (
                <ArtFrame uid={uid} x={PX} y={PY} w={PW} h={PH}>
                    <ArtPicture uid={uid} w={PW} h={PH} blurBack />
                    <g data-move="grow">
                        <Person w={PW} h={PH} />
                    </g>
                </ArtFrame>
            );
        case 'signature':
            return (
                <g>
                    <ArtSheet x={22} y={22} w={74} h={60} fill="#fbf6ea" />
                    <path
                        d="M30 62 c8 -22 14 -22 12 -4 c-2 14 10 -18 18 -12 c6 4 -4 14 4 12 c6 -2 10 -10 18 -8"
                        fill="none"
                        stroke="#1d2a6b"
                        strokeWidth={2}
                        strokeLinecap="round"
                    />
                    <ArtArrow x1={100} y1={52} x2={118} y2={52} />
                    <g data-move="right">
                        <ArtFrame uid={uid} x={122} y={22} w={66} h={60}>
                            <Checker uid={uid} w={66} h={60} />
                            <path
                                d="M8 40 c8 -22 14 -22 12 -4 c-2 14 10 -18 18 -12 c6 4 -4 14 4 12 c6 -2 10 -10 18 -8"
                                fill="none"
                                stroke="#1d2a6b"
                                strokeWidth={2}
                                strokeLinecap="round"
                            />
                        </ArtFrame>
                    </g>
                </g>
            );
        case 'text':
            return (
                <Photo uid={uid}>
                    <text
                        data-move="pop"
                        x={PW / 2}
                        y={PH / 2}
                        fontSize={22}
                        fontWeight={850}
                        fill="#ffffff"
                        stroke="rgb(0 0 0 / .25)"
                        strokeWidth={0.6}
                        textAnchor="middle"
                        dominantBaseline="central"
                        style={{ fontFamily: 'var(--font-sans)' }}
                    >
                        Hello!
                    </text>
                    <rect
                        data-move="blink"
                        x={PW / 2 + 38}
                        y={PH / 2 - 12}
                        width={2}
                        height={24}
                        fill="#ffffff"
                    />
                </Photo>
            );
        case 'ocr':
        case 'ascii':
            return (
                <g>
                    <ArtFrame uid={uid} x={16} y={20} w={78} h={64}>
                        <ArtPicture uid={uid} w={78} h={64} />
                        {fx === 'ocr' ? (
                            <g>
                                <rect
                                    x={10}
                                    y={14}
                                    width={58}
                                    height={22}
                                    rx={3}
                                    fill="#ffffff"
                                    opacity={0.92}
                                />
                                <ArtLines
                                    x={15}
                                    y={20}
                                    w={48}
                                    rows={[1, 0.7]}
                                    gap={7}
                                    h={3}
                                    fill={INK.night}
                                />
                            </g>
                        ) : null}
                    </ArtFrame>
                    <ArtArrow x1={98} y1={52} x2={114} y2={52} />
                    <ArtSheet x={118} y={18} w={72} h={68} />
                    {fx === 'ocr' ? (
                        <ArtLines
                            x={126}
                            y={30}
                            w={56}
                            rows={[1, 0.7, 0.9, 0.5, 0.8]}
                            gap={10}
                            h={3.5}
                            fill={INK.hue}
                        />
                    ) : (
                        <g data-move="type">
                            {['@@%#*+=-', '@%#*+=-:', '%#*+=-:.', '#*+=-:. '].map((row, index) => (
                                <ArtText
                                    key={row}
                                    x={154}
                                    y={32 + index * 12}
                                    size={8.5}
                                    mono
                                    fill={INK.ink}
                                >
                                    {row}
                                </ArtText>
                            ))}
                        </g>
                    )}
                </g>
            );
        case 'ask':
            return (
                <Photo uid={uid}>
                    <rect
                        x={14}
                        y={PH - 26}
                        width={PW - 28}
                        height={18}
                        rx={9}
                        fill="#ffffff"
                        opacity={0.95}
                    />
                    <path
                        data-move="pop"
                        d={`M24 ${PH - 17} l1.6 -4 l1.6 4 l4 1.6 l-4 1.6 l-1.6 4 l-1.6 -4 l-4 -1.6 Z`}
                        fill={INK.hue}
                    />
                    <ArtLines x={36} y={PH - 18.5} w={60} rows={[1]} h={3} fill="#9aa7b4" />
                </Photo>
            );
        case 'edit':
            return (
                <g>
                    <ArtFrame uid={uid} x={14} y={16} w={124} h={78}>
                        <ArtPicture uid={uid} w={124} h={78} />
                    </ArtFrame>
                    <Sliders />
                </g>
            );
        case 'viewer':
            return (
                <Photo uid={uid}>
                    <g data-move="glide">
                        <circle
                            cx={88}
                            cy={40}
                            r={20}
                            fill="rgb(255 255 255 / .25)"
                            stroke="#ffffff"
                            strokeWidth={3}
                        />
                        <path
                            d="M102 54 L116 68"
                            stroke="#ffffff"
                            strokeWidth={5}
                            strokeLinecap="round"
                        />
                    </g>
                </Photo>
            );
        case 'camera':
            return (
                <Photo uid={uid} person>
                    <g data-move="tighten">
                        <Corner x={10} y={10} dx={1} dy={1} />
                        <Corner x={PW - 10} y={10} dx={-1} dy={1} />
                        <Corner x={10} y={PH - 10} dx={1} dy={-1} />
                        <Corner x={PW - 10} y={PH - 10} dx={-1} dy={-1} />
                    </g>
                    <circle data-move="blink" cx={PW - 22} cy={18} r={4} fill={INK.red} />
                </Photo>
            );
        default:
            return (
                <g>
                    <Photo uid={uid} />
                    {a ? <ArtPill cx={PX + PW - 14} cy={PY + PH - 4} text={a} /> : null}
                </g>
            );
    }
}
