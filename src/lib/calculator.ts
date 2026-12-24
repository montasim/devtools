export type CalcContext = { degrees: boolean; gradians?: boolean; ans: number; mem: number };
export type Notation = 'Normal' | 'Fixed' | 'Scientific' | 'Engineering';
export type CalcOutcome =
    { value: number; error?: undefined } | { value?: undefined; error: string };

type Token =
    { kind: 'num'; value: number } | { kind: 'name'; name: string } | { kind: 'op'; op: string };

class CalcError extends Error {}

const SYMBOLS: Record<string, string> = { '×': '*', '·': '*', '÷': '/', '−': '-', '–': '-' };

function tokenize(text: string): Token[] {
    const tokens: Token[] = [];
    const number = /^(?:\d+\.?\d*|\.\d+)(?:E[+-]?\d+)?/;
    const name = /^(?:log2(?=\s*\()|[a-zA-Z]+|[πτφΓ])/;
    let rest = text;
    while (rest.length) {
        const space = /^\s+/.exec(rest);
        if (space) {
            rest = rest.slice(space[0].length);
            continue;
        }
        const num = number.exec(rest);
        if (num) {
            tokens.push({ kind: 'num', value: parseFloat(num[0]) });
            rest = rest.slice(num[0].length);
            continue;
        }
        const word = name.exec(rest);
        if (word) {
            tokens.push({ kind: 'name', name: word[0] });
            rest = rest.slice(word[0].length);
            continue;
        }
        const op = SYMBOLS[rest[0]] ?? rest[0];
        if (!'+-*/^()!%,√'.includes(op))
            throw new CalcError(`“${rest[0]}” isn’t something I can calculate`);
        tokens.push({ kind: 'op', op });
        rest = rest.slice(1);
    }
    return tokens;
}

const factorial = (x: number) => {
    if (!Number.isInteger(x) || x < 0 || x > 170)
        throw new CalcError('Factorial needs a whole number from 0 to 170');
    let result = 1;
    for (let i = 2; i <= x; i++) result *= i;
    return result;
};

const choose = (n: number, k: number, ordered: boolean) => {
    if (![n, k].every(Number.isInteger) || k < 0 || n < k)
        throw new CalcError('nCr and nPr need whole numbers with n ≥ r ≥ 0');
    let result = 1;
    for (let i = 0; i < k; i++) result = (result * (n - i)) / (ordered ? 1 : i + 1);
    return Math.round(result);
};

const gamma = (x: number): number => {
    if (Number.isInteger(x) && x <= 0) throw new CalcError('Γ is undefined at 0, −1, −2 …');
    if (Number.isInteger(x) && x <= 171) return factorial(x - 1);
    if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
    const z = x - 1;
    const sum = LANCZOS.reduce((total, part, i) => total + (i ? part / (z + i) : part), 0);
    const t = z + 7.5;
    return Math.sqrt(2 * Math.PI) * t ** (z + 0.5) * Math.exp(-t) * sum;
};
const LANCZOS = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313,
    -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6,
    1.5056327351493116e-7,
];

const wholes = (name: string, values: number[]) => {
    if (!values.every(Number.isSafeInteger)) throw new CalcError(`${name} needs whole numbers`);
    return values.map(Math.abs) as [number, number];
};
const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const over = (name: string, value: number) => {
    if (value === 0) throw new CalcError(`${name} is undefined there`);
    return 1 / value;
};

function functions(ctx: CalcContext): Record<string, [number, (...args: number[]) => number]> {
    const toRad = (x: number) =>
        ctx.gradians ? (x * Math.PI) / 200 : ctx.degrees ? (x * Math.PI) / 180 : x;
    const fromRad = (x: number) =>
        ctx.gradians ? (x * 200) / Math.PI : ctx.degrees ? (x * 180) / Math.PI : x;
    const exact = (x: number) => (Math.abs(x) < 1e-15 ? 0 : x);
    return {
        sin: [1, (x) => exact(Math.sin(toRad(x)))],
        cos: [1, (x) => exact(Math.cos(toRad(x)))],
        tan: [
            1,
            (x) => {
                if (exact(Math.cos(toRad(x))) === 0) throw new CalcError('tan is undefined there');
                return exact(Math.tan(toRad(x)));
            },
        ],
        asin: [1, (x) => fromRad(Math.asin(x))],
        acos: [1, (x) => fromRad(Math.acos(x))],
        atan: [1, (x) => fromRad(Math.atan(x))],
        sec: [1, (x) => over('sec', exact(Math.cos(toRad(x))))],
        csc: [1, (x) => over('csc', exact(Math.sin(toRad(x))))],
        cot: [1, (x) => exact(Math.cos(toRad(x))) * over('cot', exact(Math.sin(toRad(x))))],
        asec: [1, (x) => fromRad(Math.acos(1 / x))],
        acsc: [1, (x) => fromRad(Math.asin(1 / x))],
        acot: [1, (x) => fromRad(Math.PI / 2 - Math.atan(x))],
        sinh: [1, Math.sinh],
        cosh: [1, Math.cosh],
        tanh: [1, Math.tanh],
        asinh: [1, Math.asinh],
        acosh: [1, Math.acosh],
        atanh: [1, Math.atanh],
        sqrt: [1, Math.sqrt],
        cbrt: [1, Math.cbrt],
        root: [2, (x, n) => (x < 0 && n % 2 === 1 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n))],
        ln: [1, Math.log],
        log: [1, Math.log10],
        log2: [1, Math.log2],
        logn: [2, (x, base) => Math.log(x) / Math.log(base)],
        exp: [1, Math.exp],
        gamma: [1, gamma],
        Γ: [1, gamma],
        floor: [1, Math.floor],
        ceil: [1, Math.ceil],
        round: [1, (x) => Math.sign(x) * Math.round(Math.abs(x))],
        sgn: [1, Math.sign],
        mod: [
            2,
            (a, b) => {
                if (b === 0) throw new CalcError('Can’t divide by zero');
                return a - b * Math.floor(a / b);
            },
        ],
        gcd: [2, (a, b) => gcd(...wholes('gcd', [a, b]))],
        lcm: [
            2,
            (a, b) => {
                const [x, y] = wholes('lcm', [a, b]);
                return x && y ? (x / gcd(x, y)) * y : 0;
            },
        ],
        abs: [1, Math.abs],
        nCr: [2, (n, k) => choose(n, k, false)],
        nPr: [2, (n, k) => choose(n, k, true)],
    };
}

function parse(tokens: Token[], ctx: CalcContext) {
    const fns = functions(ctx);
    const constants: Record<string, number> = {
        pi: Math.PI,
        π: Math.PI,
        tau: 2 * Math.PI,
        τ: 2 * Math.PI,
        phi: (1 + Math.sqrt(5)) / 2,
        φ: (1 + Math.sqrt(5)) / 2,
        e: Math.E,
        ans: ctx.ans,
        mem: ctx.mem,
    };
    let at = 0;
    const peek = () => tokens[at];
    const isOp = (op: string) => {
        const token = peek();
        return token?.kind === 'op' && token.op === op;
    };
    const expect = (op: string) => {
        if (isOp(op)) at++;
        else if (op !== ')' || peek()) throw new CalcError(`Expected “${op}”`);
    };
    const startsValue = () => {
        const token = peek();
        return Boolean(token && (token.kind !== 'op' || token.op === '(' || token.op === '√'));
    };

    const sum = (): number => {
        let value = product();
        while (isOp('+') || isOp('-')) {
            const op = (tokens[at++] as { op: string }).op;
            const right = product();
            value = op === '+' ? value + right : value - right;
        }
        return value;
    };
    const product = (): number => {
        let value = unary();
        for (;;) {
            if (isOp('*')) {
                at++;
                value *= unary();
            } else if (isOp('/')) {
                at++;
                const right = unary();
                if (right === 0) throw new CalcError('Can’t divide by zero');
                value /= right;
            } else if (startsValue()) value *= power();
            else return value;
        }
    };
    const unary = (): number => {
        if (isOp('-')) {
            at++;
            return -unary();
        }
        if (isOp('+')) {
            at++;
            return unary();
        }
        return power();
    };
    const power = (): number => {
        const base = postfix();
        if (!isOp('^')) return base;
        at++;
        return Math.pow(base, unary());
    };
    const postfix = (): number => {
        let value = primary();
        for (;;) {
            if (isOp('!')) value = factorial(value);
            else if (isOp('%')) value /= 100;
            else return value;
            at++;
        }
    };
    const primary = (): number => {
        const token = peek();
        if (!token) throw new CalcError('The expression ends too early');
        at++;
        if (token.kind === 'num') return token.value;
        if (token.kind === 'name') {
            const fn = fns[token.name] ?? fns[token.name.toLowerCase()];
            if (fn) {
                if (!isOp('('))
                    throw new CalcError(`Put brackets after ${token.name}, like ${token.name}(30)`);
                at++;
                const args = [sum()];
                while (isOp(',')) {
                    at++;
                    args.push(sum());
                }
                expect(')');
                if (args.length !== fn[0])
                    throw new CalcError(
                        `${token.name} takes ${fn[0] === 1 ? 'one value' : 'two values'}`,
                    );
                return fn[1](...args);
            }
            const constant = constants[token.name] ?? constants[token.name.toLowerCase()];
            if (constant === undefined) throw new CalcError(`Unknown name “${token.name}”`);
            return constant;
        }
        if (token.op === '(') {
            const value = sum();
            expect(')');
            return value;
        }
        if (token.op === '√') return Math.sqrt(unary());
        throw new CalcError(`Unexpected “${token.op}”`);
    };

    const value = sum();
    if (peek()) {
        const token = peek();
        throw new CalcError(
            token?.kind === 'op' && token.op === ')'
                ? 'There’s an extra “)”'
                : 'Check the expression',
        );
    }
    return value;
}

export function evaluate(expression: string, ctx: CalcContext): CalcOutcome | undefined {
    if (!expression.trim()) return undefined;
    try {
        const value = parse(tokenize(expression), ctx);
        if (Number.isNaN(value)) return { error: 'Not a real number' };
        if (!Number.isFinite(value)) return { error: 'The result is too large' };
        return { value };
    } catch (error) {
        if (error instanceof CalcError) return { error: error.message };
        throw error;
    }
}

export const randomPart = () => Math.random().toFixed(10);

export function plainNumber(value: number) {
    return String(Number(value.toPrecision(12))).replace('e', 'E');
}

export function displayNumber(value: number) {
    const rounded = Number(value.toPrecision(12));
    const size = Math.abs(rounded);
    if (size >= 1e15 || (size > 0 && size < 1e-9))
        return rounded
            .toExponential(9)
            .replace(/\.?0+e/, 'e')
            .replace('e+', ' × 10^')
            .replace('e-', ' × 10^−');
    return rounded.toLocaleString('en-GB', { maximumFractionDigits: 10 }).replace('-', '−');
}

export function notedNumber(value: number, notation: Notation, digits: number) {
    const places = Math.min(12, Math.max(0, Math.round(digits)));
    if (notation === 'Normal' || (notation === 'Fixed' && Math.abs(value) >= 1e15))
        return displayNumber(value);
    if (notation === 'Fixed')
        return value
            .toLocaleString('en-GB', {
                minimumFractionDigits: places,
                maximumFractionDigits: places,
            })
            .replace('-', '−');
    let [mantissa = '0', power = '0'] = value.toExponential(places).split('e');
    if (notation === 'Engineering' && value !== 0) {
        const step = Number(power) - (((Number(power) % 3) + 3) % 3);
        mantissa = (value / 10 ** step).toFixed(places);
        power = String(step);
        if (Math.abs(Number(mantissa)) >= 1000) {
            mantissa = (Number(mantissa) / 1000).toFixed(places);
            power = String(step + 3);
        }
    }
    return `${mantissa} × 10^${Number(power)}`.replaceAll('-', '−');
}

export function prettyExpression(expression: string) {
    return expression
        .replace(/\*/g, '×')
        .replace(/\//g, '÷')
        .replace(/(?<!E)-/g, '−');
}

const DEG: CalcContext = { degrees: true, ans: 0, mem: 0 };
const RAD: CalcContext = { degrees: false, ans: 0, mem: 0 };

console.assert(evaluate('sin(30) + 2^3', DEG)?.value === 8.5, 'sin 30° + 2³ is 8.5');
console.assert(Math.abs((evaluate('sin(30)', RAD)?.value ?? 0) + 0.988031624) < 1e-9, 'sin 30 rad');
console.assert(evaluate('2 + 3 × 4', DEG)?.value === 14, 'precedence');
console.assert(evaluate('-2^2', DEG)?.value === -4, 'unary minus binds looser than ^');
console.assert(evaluate('2^3^2', DEG)?.value === 512, '^ is right-associative');
console.assert(evaluate('5! + 50%', DEG)?.value === 120.5, 'factorial and percent');
console.assert(evaluate('2π', DEG)?.value === 2 * Math.PI, 'implicit multiplication');
console.assert(evaluate('root(27, 3) + nCr(10, 3)', DEG)?.value === 123, 'root and nCr');
console.assert(
    evaluate('ans × 2 + mem', { degrees: true, ans: 4, mem: 1 })?.value === 9,
    'ans and mem',
);
console.assert(evaluate('sqrt(16', DEG)?.value === 4, 'closing bracket at the end is optional');
console.assert(evaluate('1/0', DEG)?.error === 'Can’t divide by zero', 'division by zero');
console.assert(
    evaluate('2 +', DEG)?.error === 'The expression ends too early',
    'trailing operator',
);
console.assert(evaluate('foo(2)', DEG)?.error === 'Unknown name “foo”', 'unknown name');
console.assert(evaluate('sqrt(-1)', DEG)?.error === 'Not a real number', 'not real');
const close = (expression: string, answer: number, ctx = DEG) =>
    Math.abs((evaluate(expression, ctx)?.value ?? NaN) - answer) < 1e-9;
console.assert(close('sin(100)', 1, { ...DEG, gradians: true }), '100 gradians is a right angle');
console.assert(
    close('sinh(1) + sec(60) + acot(1)', Math.sinh(1) + 47) &&
        close('log2(8) + logn(81, 3) + Γ(0.5)^2', 7 + Math.PI) &&
        close('gcd(12, 18) + lcm(4, 6) + mod(-7, 3) + gamma(5)', 6 + 12 + 2 + 24) &&
        close('2τ + φ', 4 * Math.PI + 1.618033988749895),
    'the extra functions and constants',
);
console.assert(evaluate('cot(0)', DEG)?.error === 'cot is undefined there', 'cot 0');
console.assert(
    notedNumber(12345.678, 'Engineering', 3) === '12.346 × 10^3' &&
        notedNumber(999_999.9, 'Engineering', 1) === '1.0 × 10^6' &&
        notedNumber(0.00012, 'Scientific', 2) === '1.20 × 10^−4' &&
        notedNumber(2, 'Fixed', 2) === '2.00',
    'number formats',
);
console.assert(evaluate('   ', DEG) === undefined, 'empty');
console.assert(displayNumber(1234.5) === '1,234.5', 'grouping');
