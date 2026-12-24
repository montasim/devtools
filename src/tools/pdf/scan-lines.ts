import type { Rule } from '@/tools/pdf/page-layout';

type Picture = { data: Uint8ClampedArray; width: number; height: number };
type Band = { from: number; to: number; area: number; sum: number; last: number; runs: number[][] };

const DARK = 150;
const THICK = 9;

function bandsIn({ data, width, height }: Picture, across: boolean, least: number) {
    const [lines, length] = across ? [height, width] : [width, height];
    const dark = (line: number, at: number) => {
        const index = (across ? line * width + at : at * width + line) * 4;
        return data[index] * 0.3 + data[index + 1] * 0.59 + data[index + 2] * 0.11 < DARK;
    };
    const done: Band[] = [];
    let open: Band[] = [];
    for (let line = 0; line < lines; line++) {
        for (let at = 0; at < length; at++) {
            if (!dark(line, at)) continue;
            const from = at;
            while (at < length && dark(line, at)) at++;
            if (at - from < least) continue;
            const run = [line, from, at];
            const band = open.find(
                (one) =>
                    line - one.last <= 2 &&
                    (one.runs.at(-1)?.[1] ?? 0) <= at + 3 &&
                    (one.runs.at(-1)?.[2] ?? 0) >= from - 3,
            );
            if (band) {
                band.runs.push(run);
                band.from = Math.min(band.from, from);
                band.to = Math.max(band.to, at);
                band.area += at - from;
                band.sum += line * (at - from);
                band.last = line;
            } else
                open.push({
                    from,
                    to: at,
                    area: at - from,
                    sum: line * (at - from),
                    last: line,
                    runs: [run],
                });
        }
        done.push(...open.filter((one) => line - one.last > 2));
        open = open.filter((one) => line - one.last <= 2);
    }
    return [...done, ...open].filter((one) => one.area / (one.to - one.from) <= THICK);
}

export function takeLines(picture: Picture, dpi: number): Rule[] {
    const scale = 72 / dpi;
    const near = dpi / 24;
    const middle = (band: Band) => band.sum / band.area;
    const level = bandsIn(picture, true, Math.round(dpi * 0.4));
    const upright = bandsIn(picture, false, Math.round(dpi * 0.12)).filter((band) =>
        level.some(
            (one) =>
                middle(one) >= band.from - near &&
                middle(one) <= band.to + near &&
                middle(band) >= one.from - near &&
                middle(band) <= one.to + near,
        ),
    );
    const { data, width, height } = picture;
    const clear = (x: number, y: number) => {
        if (x >= 0 && y >= 0 && x < width && y < height)
            data.fill(255, (y * width + x) * 4, (y * width + x) * 4 + 4);
    };
    return [level, upright].flatMap((bands, turned) =>
        bands.map((band) => {
            for (const [line, from, to] of band.runs)
                for (let at = from - 1; at <= to; at++)
                    for (const beside of [line - 1, line, line + 1])
                        if (turned) clear(beside, at);
                        else clear(at, beside);
            return {
                across: !turned,
                at: middle(band) * scale,
                from: band.from * scale,
                to: band.to * scale,
            };
        }),
    );
}

const side = 120;
const sheet = { data: new Uint8ClampedArray(side * side * 4).fill(255), width: side, height: side };
const ink = (x: number, y: number) =>
    sheet.data.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
for (let at = 10; at < 110; at++)
    for (const line of [10, 60, 110]) {
        ink(at, line);
        ink(line, at);
    }
for (let at = 25; at < 45; at++) ink(35, at);
const found = takeLines(sheet, 72);
console.assert(
    found.filter((rule) => rule.across).length === 3 &&
        found.filter((rule) => !rule.across).length === 3 &&
        sheet.data[(60 * side + 30) * 4] === 255 &&
        sheet.data[(30 * side + 35) * 4] === 0,
    'table lines are taken off a scan and its letters are kept',
);
