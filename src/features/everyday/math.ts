import { describeNumbers, parseNumbers } from '@/features/data-tools/statistics';
import { asText, choose, num, type UtilitySetting, type UtilityValues } from './specs';
import { displayNumber, gcd, integer, n, nonzero, percent, result, s } from './result';
import { factorial, scientific } from './scientific';

const a = num('a', 'First value', 60);
const b = num('b', 'Second value', 75);
const modes = ['Percent of', 'What percent', 'Percent change', 'Percent difference'] as const;
const ratio = [asText('a', 'A', '4'), asText('b', 'B', '6'), asText('c', 'C', '10')];
export const mathFields = {
    scientific: [
        asText('expression', 'Expression', 'sin(30) + 2^3'),
        choose('angle', 'Angle', ['Degrees', 'Radians']),
        num('answer', 'Previous answer', 0, -1e300, 1e300),
        num('memory', 'Memory', 0, -1e300, 1e300),
    ],
    percentage: [choose('mode', 'Calculation', modes), a, b],
    'percent-change': [num('a', 'Original value', 60), num('b', 'New value', 75)],
    ratio,
    proportion: ratio,
    average: [asText('list', 'Numbers', '4, 8, 12', 'multiline', 40000)],
    'weighted-average': [asText('pairs', 'Value, weight', '70, 1\n90, 3', 'multiline', 40000)],
    prime: [num('value', 'Whole number', 97, 2, 1e12, 1)],
    'gcd-lcm': [asText('a', 'First integer', '48'), asText('b', 'Second integer', '18')],
    factorial: [num('value', 'Whole number', 10, 0, 1000, 1)],
    'power-root': [
        num('a', 'Value', 16),
        num('b', 'Exponent or root', 2),
        choose('mode', 'Operation', ['Power', 'Root']),
    ],
    logarithm: [num('a', 'Value', 100, 1e-12, 1e12), num('b', 'Base', 10, 1e-12, 1e12)],
    modulo: [asText('a', 'Dividend', '-17'), asText('b', 'Divisor', '5')],
    quadratic: [num('a', 'a', 1), num('b', 'b', -3), num('c', 'c', 2)],
    fraction: [
        asText('a', 'First fraction', '1/3'),
        asText('b', 'Second fraction', '1/6'),
        choose('mode', 'Operation', ['Add', 'Subtract', 'Multiply', 'Divide']),
    ],
} satisfies Record<string, UtilitySetting[]>;
export type MathTask = keyof typeof mathFields;

function rational(text: string): [bigint, bigint] {
    const match = /^([+-]?\d{1,100})(?:\s*\/\s*([+-]?\d{1,100})|\.(\d{1,100}))?$/.exec(text.trim());
    if (!match) throw new Error('Enter a fraction like 3/4 or a finite decimal.');
    if (match[2]) {
        const divisor = integer(match[2]);
        if (!divisor) throw new Error('The denominator must be different from zero.');
        const sign = divisor < 0n ? -1n : 1n;
        return [integer(match[1]) * sign, divisor * sign];
    }
    if (match[3]) return [BigInt(match[1] + match[3]), 10n ** BigInt(match[3].length)];
    return [integer(match[1]), 1n];
}
function fraction(a: string, b: string, operation: string) {
    const [x, y] = rational(a);
    const [p, q] = rational(b);
    let top =
        operation === 'Divide'
            ? x * q
            : operation === 'Multiply'
              ? x * p
              : operation === 'Subtract'
                ? x * q - p * y
                : x * q + p * y;
    let bottom = operation === 'Divide' ? y * p : y * q;
    if (!bottom) throw new Error('A fraction cannot be divided by zero.');
    const factor = gcd(top, bottom) * (bottom < 0n ? -1n : 1n);
    top /= factor;
    bottom /= factor;
    return result({
        Fraction: bottom === 1n ? String(top) : top + '/' + bottom,
        Decimal: Number(top) / Number(bottom),
    });
}
function isPrime(value: number) {
    if (value === 2 || value === 3) return true;
    if (value < 2 || value % 2 === 0 || value % 3 === 0) return false;
    for (let i = 5; i * i <= value; i += 6)
        if (value % i === 0 || value % (i + 2) === 0) return false;
    return true;
}
function prime(value: number) {
    let remainder = value;
    const factors: number[] = [];
    for (let i = 2; i * i <= remainder; i += i === 2 ? 1 : 2) {
        while (remainder % i === 0) {
            factors.push(i);
            remainder /= i;
        }
    }
    if (remainder > 1) factors.push(remainder);
    let next = value + 1;
    while (!isPrime(next)) next++;
    return result({
        'Is prime': factors.length === 1 ? 'Yes' : 'No',
        'Prime factors': factors.join(' × '),
        'Next prime': next,
    });
}
export function computeMath(slug: MathTask, v: UtilityValues) {
    const a = n(v, 'a'),
        b = n(v, 'b'),
        c = n(v, 'c'),
        mode = s(v, 'mode');
    switch (slug) {
        case 'scientific':
            return result({
                Result: scientific(
                    s(v, 'expression'),
                    s(v, 'angle') === 'Degrees',
                    n(v, 'answer'),
                    n(v, 'memory'),
                ),
            });
        case 'percent-change':
        case 'percentage': {
            if (slug === 'percent-change' || mode === 'Percent change')
                return result({
                    Change: percent(((b - a) / Math.abs(nonzero(a, 'Original value'))) * 100),
                    Difference: b - a,
                });
            if (mode === 'Percent difference')
                return result({
                    Difference:
                        a === b
                            ? '0%'
                            : percent((Math.abs(a - b) / ((Math.abs(a) + Math.abs(b)) / 2)) * 100),
                });
            if (mode === 'What percent')
                return result({ Percent: percent((a / nonzero(b, 'Second value')) * 100) });
            return result({ Result: (a * b) / 100 });
        }
        case 'ratio':
        case 'proportion': {
            const [x, y] = rational(s(v, 'a')),
                [p, q] = rational(s(v, 'b')),
                [r, t] = rational(s(v, 'c'));
            const top = x * q,
                bottom = p * y,
                unit = gcd(top, bottom);
            if (!unit) throw new Error('At least one part of the ratio must be nonzero.');
            const solution = x
                ? displayNumber(
                      ((Number(p) / Number(q)) * (Number(r) / Number(t))) / (Number(x) / Number(y)),
                  )
                : 'Undefined';
            if (!x && slug === 'proportion') throw new Error('A must be different from zero.');
            return result({
                'Simplified ratio': String(top / unit) + ' : ' + String(bottom / unit),
                'Solved value (x)': solution,
            });
        }
        case 'average': {
            const { mean, sum, count } = describeNumbers(parseNumbers(s(v, 'list')));
            return result({ Mean: mean, Sum: sum, Count: count });
        }
        case 'weighted-average': {
            let total = 0,
                weight = 0;
            for (const line of s(v, 'pairs')
                .trim()
                .split(/\r?\n/)
                .filter((line) => line.trim())) {
                const pair = parseNumbers(line);
                if (pair.length !== 2 || pair[1] < 0)
                    throw new Error('Enter one value and nonnegative weight per line.');
                total += pair[0] * pair[1];
                weight += pair[1];
            }
            return result({
                'Weighted mean': total / nonzero(weight, 'Total weight'),
                'Weighted sum': total,
                'Total weight': weight,
            });
        }
        case 'prime':
            return prime(n(v, 'value'));
        case 'gcd-lcm': {
            const x = integer(s(v, 'a')),
                y = integer(s(v, 'b')),
                div = gcd(x, y);
            const lcm = div ? (x / div) * y : 0n;
            return result({ GCD: div, LCM: lcm < 0n ? -lcm : lcm });
        }
        case 'factorial':
            return result({ Factorial: factorial(BigInt(n(v, 'value'))) });
        case 'power-root': {
            if (mode === 'Power') return result({ Power: a ** b });
            nonzero(b, 'Root degree');
            if (a < 0 && (!Number.isInteger(b) || Math.abs(b % 2) !== 1))
                throw new Error('Use an odd integer root for negative numbers.');
            return result({ Root: a < 0 ? -((-a) ** (1 / b)) : a ** (1 / b) });
        }
        case 'logarithm': {
            if (b === 1) throw new Error('The logarithm base must differ from one.');
            return result({
                Logarithm: Math.log(a) / Math.log(b),
                'Natural logarithm': Math.log(a),
                'Base-2 logarithm': Math.log2(a),
            });
        }
        case 'modulo': {
            const x = integer(s(v, 'a')),
                y = integer(s(v, 'b'));
            if (!y) throw new Error('The divisor must differ from zero.');
            const remainder = x % y,
                abs = y < 0n ? -y : y;
            return result({
                Quotient: x / y,
                Remainder: remainder,
                Modulo: (remainder + abs) % abs,
            });
        }
        case 'quadratic': {
            if (!a) {
                if (!b)
                    throw new Error(
                        c ? 'This equation has no solution.' : 'Every real number is a solution.',
                    );
                return result({ Root: -c / b });
            }
            const d = b * b - 4 * a * c;
            if (d < 0) {
                const real = displayNumber(-b / (2 * a)),
                    imag = displayNumber(Math.sqrt(-d) / Math.abs(2 * a));
                return result({
                    Discriminant: d,
                    'Root 1': real + ' + ' + imag + 'i',
                    'Root 2': real + ' − ' + imag + 'i',
                });
            }
            const q = -0.5 * (b + (b < 0 ? -1 : 1) * Math.sqrt(d));
            return result({ Discriminant: d, 'Root 1': q / a, 'Root 2': q ? c / q : 0 });
        }
        case 'fraction':
            return fraction(s(v, 'a'), s(v, 'b'), mode);
    }
}
