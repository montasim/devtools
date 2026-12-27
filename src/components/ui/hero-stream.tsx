import { useEffect, useRef, useState } from 'react';

import { motionAllowed, uiZoom } from '@/lib/appearance';

type Point = { x: number; y: number };
type Lane = { from: Point; bend: Point; to: Point; pill: 'left' | 'right' | 'below' };
type Token = { lane: number; at: number; speed: number; kind: number };
type Arrival = { lane: number; label: string; age: number };
type Look = { line: string; word: string; accent: string; fill: string; font: string };

const KINDS: [string, string][] = [
    ['{"id": 7}', 'JSON'],
    ['report.pdf', 'PDF'],
    ['SELECT *', 'SQL'],
    ['photo.jpg', 'JPG'],
    ['id,name', 'CSV'],
    ['eyJhbGci', 'JWT'],
    ['ports:', 'YAML'],
    ['curl -X', 'cURL'],
    ['song.mp3', 'MP3'],
    ['# Title', 'Markdown'],
    ['https://', 'URL'],
    ['logo.svg', 'SVG'],
    ['SGVsbG8=', 'Base64'],
    ['clip.mp4', 'MP4'],
    ['<?xml', 'XML'],
    ['files.zip', 'ZIP'],
    ['17672256', 'Unix'],
];

const FRAME_MS = 1000 / 40;
const LONGEST_STEP = 0.05;
const ARRIVAL_SECONDS = 1.7;
const SIDE_LANES = 5;
const ROOM_FOR_SIDES = 120;
const FADE_MS = 200;

const mirrored = (lane: Lane, width: number): Lane => ({
    from: { x: width - lane.from.x, y: lane.from.y },
    bend: { x: width - lane.bend.x, y: lane.bend.y },
    to: { x: width - lane.to.x, y: lane.to.y },
    pill: lane.pill === 'below' ? 'below' : 'right',
});

function lanesFor(width: number, height: number, card: DOMRect, title: number): Lane[] {
    const left: Lane[] =
        card.left >= ROOM_FOR_SIDES
            ? Array.from({ length: SIDE_LANES }, (_, row) => {
                  const y = height * (0.1 + row * 0.19);
                  return {
                      from: { x: -20, y },
                      bend: { x: Math.min(card.left * 0.6, title * 0.45), y },
                      to: {
                          x: card.left + 4,
                          y: card.top + card.height * (0.14 + row * 0.18),
                      },
                      pill: 'left',
                  };
              })
            : [
                  {
                      from: { x: -20, y: height - 9 },
                      bend: { x: width * 0.42, y: height - 9 },
                      to: { x: width * 0.44, y: card.bottom - 6 },
                      pill: 'below',
                  },
              ];
    return left.flatMap((lane) => [lane, mirrored(lane, width)]);
}

function pointOn({ from, bend, to }: Lane, at: number): Point {
    const rest = 1 - at;
    const along = (axis: 'x' | 'y') =>
        rest * rest * from[axis] + 2 * rest * at * bend[axis] + at * at * to[axis];
    return { x: along('x'), y: along('y') };
}

function lookOf(canvas: HTMLCanvasElement): Look {
    const style = getComputedStyle(canvas);
    return {
        line: style.borderTopColor,
        word: style.outlineColor,
        accent: style.color,
        fill: style.caretColor,
        font: style.fontFamily,
    };
}

function stream(canvas: HTMLCanvasElement) {
    const context = canvas.getContext('2d');
    const hero = canvas.parentElement;
    const card = hero?.querySelector('[data-slot=drop-card]');
    const headline = hero?.querySelector('h1');
    if (!context || !hero || !card || !headline) return undefined;

    const words = document.createRange();
    let lanes: Lane[] = [];
    let tokens: Token[] = [];
    let arrivals: Arrival[] = [];
    let look = lookOf(canvas);
    let next = 0;
    let frame = 0;
    let last = 0;
    let width = 0;
    let height = 0;

    const nextKind = () => next++ % KINDS.length;
    const speed = () => 0.055 + Math.random() * 0.03;

    const measure = () => {
        const zoom = uiZoom();
        const sharp = Math.min(2, devicePixelRatio) * zoom;
        const around = hero.getBoundingClientRect();
        const box = card.getBoundingClientRect();
        words.selectNodeContents(headline);
        width = around.width / zoom;
        height = around.height / zoom;
        canvas.width = Math.round(width * sharp);
        canvas.height = Math.round(height * sharp);
        context.setTransform(sharp, 0, 0, sharp, 0, 0);
        lanes = lanesFor(
            width,
            height,
            new DOMRect(
                (box.left - around.left) / zoom,
                (box.top - around.top) / zoom,
                box.width / zoom,
                box.height / zoom,
            ),
            (words.getBoundingClientRect().left - around.left) / zoom,
        );
        if (tokens.length === lanes.length) return;
        arrivals = [];
        tokens = lanes.map((_, lane) => ({
            lane,
            at: (0.12 + lane * 0.37) % 0.85,
            speed: speed(),
            kind: nextKind(),
        }));
    };

    const drawLane = ({ from, bend, to }: Lane) => {
        context.globalAlpha = 0.6;
        context.strokeStyle = look.line;
        context.beginPath();
        context.moveTo(from.x, from.y);
        context.quadraticCurveTo(bend.x, bend.y, to.x, to.y);
        context.stroke();
    };

    const fadeLanes = () => {
        const reach = (lanes[0].to.x * 0.45) / width;
        const fade = context.createLinearGradient(0, 0, width, 0);
        fade.addColorStop(0, 'transparent');
        fade.addColorStop(reach, 'black');
        fade.addColorStop(1 - reach, 'black');
        fade.addColorStop(1, 'transparent');
        context.globalAlpha = 1;
        context.globalCompositeOperation = 'destination-in';
        context.fillStyle = fade;
        context.fillRect(0, 0, width, height);
        context.globalCompositeOperation = 'source-over';
    };

    const drawToken = ({ lane, at, kind }: Token) => {
        const path = lanes[lane];
        const { x, y } = pointOn(path, at);
        context.font = `${12 - 2.5 * at}px ${look.font}`;
        context.globalAlpha = 0.8 * Math.min(1, at / 0.16, (1 - at) / 0.08);
        context.fillStyle = look.word;
        context.fillText(KINDS[kind][0], x, y);
    };

    const drawArrival = ({ lane, label, age }: Arrival) => {
        const path = lanes[lane];
        context.font = `600 10px ${look.font}`;
        const wide = context.measureText(label).width + 14;
        const lifted = Math.min(1, age / ARRIVAL_SECONDS) * 6;
        const beside = path.pill === 'left' ? -1 : 1;
        const below = path.pill === 'below';
        const x = below ? width / 2 : path.to.x + beside * (wide / 2 + 12);
        const y = (below ? height - 11 : path.to.y) - lifted;
        context.globalAlpha = Math.min(1, age / 0.2, (ARRIVAL_SECONDS - age) / 0.5);
        context.fillStyle = look.fill;
        context.strokeStyle = look.accent;
        context.beginPath();
        context.roundRect(x - wide / 2, y - 9, wide, 18, 9);
        context.fill();
        context.stroke();
        context.fillStyle = look.accent;
        context.fillText(label, x, y + 0.5);
    };

    const draw = () => {
        context.clearRect(0, 0, width, height);
        context.lineWidth = 1;
        context.direction = 'ltr';
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        lanes.forEach(drawLane);
        fadeLanes();
        tokens.forEach(drawToken);
        arrivals.forEach(drawArrival);
        context.globalAlpha = 1;
    };

    const move = (seconds: number) => {
        arrivals = arrivals
            .map((arrival) => ({ ...arrival, age: arrival.age + seconds }))
            .filter(({ age }) => age < ARRIVAL_SECONDS);
        for (const token of tokens) {
            token.at += token.speed * seconds;
            if (token.at < 1) continue;
            const { pill } = lanes[token.lane];
            if (!arrivals.some(({ lane }) => lanes[lane].pill === pill))
                arrivals.push({ lane: token.lane, label: KINDS[token.kind][1], age: 0 });
            Object.assign(token, { at: 0, speed: speed(), kind: nextKind() });
        }
    };

    const step = (now: number) => {
        frame = requestAnimationFrame(step);
        if (now - last < FRAME_MS) return;
        move(Math.min(LONGEST_STEP, (now - last) / 1000));
        last = now;
        draw();
    };

    const stop = () => {
        cancelAnimationFrame(frame);
        frame = 0;
    };

    return {
        refresh() {
            look = lookOf(canvas);
            measure();
            draw();
        },
        play() {
            if (!frame) frame = requestAnimationFrame(step);
        },
        rest() {
            stop();
            arrivals = [];
            draw();
        },
        stop,
    };
}

export function HeroStream({ quiet }: { quiet: boolean }) {
    const canvas = useRef<HTMLCanvasElement>(null);
    const [shown, setShown] = useState(false);
    const resting = useRef(quiet);
    const update = useRef<() => void>(undefined);
    useEffect(() => {
        const node = canvas.current;
        const flow = node ? stream(node) : undefined;
        if (!node?.parentElement || !flow) return;
        const root = document.documentElement;
        let onScreen = true;
        let pause: ReturnType<typeof setTimeout> | undefined;
        const settle = () => {
            clearTimeout(pause);
            const opening = root.dataset.starting !== undefined;
            setShown(!opening);
            if (!motionAllowed()) flow.rest();
            else if (opening || !onScreen || document.hidden) flow.stop();
            else if (resting.current) pause = setTimeout(flow.stop, FADE_MS);
            else flow.play();
        };
        const repaint = () => {
            flow.refresh();
            settle();
        };
        const seen = new IntersectionObserver(([entry]) => {
            onScreen = Boolean(entry?.isIntersecting);
            settle();
        });
        const sized = new ResizeObserver(repaint);
        const styled = new MutationObserver(repaint);
        const dark = matchMedia('(prefers-color-scheme: dark)');
        seen.observe(node);
        sized.observe(node.parentElement);
        styled.observe(root, { attributes: true });
        dark.addEventListener('change', repaint);
        document.addEventListener('visibilitychange', settle);
        update.current = settle;
        repaint();
        return () => {
            clearTimeout(pause);
            flow.stop();
            seen.disconnect();
            sized.disconnect();
            styled.disconnect();
            dark.removeEventListener('change', repaint);
            document.removeEventListener('visibilitychange', settle);
        };
    }, []);
    useEffect(() => {
        resting.current = quiet;
        update.current?.();
    }, [quiet]);
    return (
        <canvas
            ref={canvas}
            aria-hidden
            data-slot="hero-stream"
            data-state={shown && !quiet ? 'on' : 'off'}
            className="pointer-events-none absolute inset-0 -z-1 size-full border-border-strong font-mono text-primary-text caret-card outline-muted-foreground"
        />
    );
}
