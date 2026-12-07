const operators: Record<string, number> = { '+': 1, '-': 1, '*': 2, '/': 2, '%': 2, '^': 4 };
export function factorial(value: bigint) {
    if (value < 0n || value > 1000n) throw new Error('Use a whole number from 0 to 1,000.');
    let total = 1n;
    for (let k = 2n; k <= value; k++) total *= k;
    return total;
}
function combinatorics(n: number, r: number, ordered: boolean) {
    if (!Number.isInteger(n) || !Number.isInteger(r) || r < 0 || n < r || n > 170)
        throw new Error('Permutations and combinations need whole numbers with 0 ≤ r ≤ n ≤ 170.');
    if (!ordered) r = Math.min(r, n - r);
    let count = 1;
    for (let i = 1; i <= r; i++) count *= ordered ? n - i + 1 : (n - i + 1) / i;
    return count < Number.MAX_SAFE_INTEGER ? Math.round(count) : count;
}
export function scientific(input: string, degrees: boolean, answer = 0, memory = 0) {
    const source = input
        .toLowerCase()
        .replaceAll('×', '*')
        .replaceAll('÷', '/')
        .replaceAll('−', '-')
        .replaceAll('π', 'pi')
        .trim();
    if (!source || source.length > 300)
        throw new Error('Enter an expression with 1 to 300 characters.');
    const lexer =
        /\s*(\d+(?:\.\d*)?(?:e[+-]?\d+)?|\.\d+(?:e[+-]?\d+)?|[a-z][a-z\d]*|[()+\-*/%^!,])/gy;
    const tokens: string[] = [];
    for (let i = 0; i < source.length;) {
        lexer.lastIndex = i;
        const m = lexer.exec(source);
        if (!m) throw new Error('Unknown symbol near ' + source.slice(i, i + 12) + '.');
        tokens.push(m[1]);
        i = lexer.lastIndex;
    }
    let position = 0;
    const angle = Math.PI / 180;
    const trig = (x: number) => (degrees ? x * angle : x);
    const inverse = (x: number) => (degrees ? x / angle : x);
    const functions: Record<string, [number, (...a: number[]) => number]> = {
        sin: [1, (x) => Math.sin(trig(x))],
        cos: [1, (x) => Math.cos(trig(x))],
        tan: [1, (x) => Math.tan(trig(x))],
        asin: [1, (x) => inverse(Math.asin(x))],
        acos: [1, (x) => inverse(Math.acos(x))],
        atan: [1, (x) => inverse(Math.atan(x))],
        sinh: [1, Math.sinh],
        cosh: [1, Math.cosh],
        tanh: [1, Math.tanh],
        sqrt: [1, Math.sqrt],
        cbrt: [1, Math.cbrt],
        abs: [1, Math.abs],
        exp: [1, Math.exp],
        ln: [1, Math.log],
        log: [1, Math.log10],
        log2: [1, Math.log2],
        floor: [1, Math.floor],
        ceil: [1, Math.ceil],
        round: [1, Math.round],
        pow: [2, Math.pow],
        root: [
            2,
            (x, y) =>
                x < 0 && Number.isInteger(y) && Math.abs(y % 2) === 1
                    ? -((-x) ** (1 / y))
                    : x ** (1 / y),
        ],
        ncr: [2, (x, y) => combinatorics(x, y, false)],
        npr: [2, (x, y) => combinatorics(x, y, true)],
    };
    const constants: Record<string, number> = { pi: Math.PI, e: Math.E, ans: answer, mem: memory };
    const powers = (op: string, a: number, b: number) => {
        switch (op) {
            case '+':
                return a + b;
            case '-':
                return a - b;
            case '*':
                return a * b;
            case '/':
                return a / b;
            case '%':
                return a % b;
            default:
                return a ** b;
        }
    };
    const read = (minimum = 0): number => {
        const token = tokens[position++];
        let left: number;
        if (token === '+' || token === '-') left = (token === '-' ? -1 : 1) * read(3);
        else if (token === '(') {
            left = read();
            if (tokens[position++] !== ')') throw new Error('Close the parenthesis.');
        } else if (token && /^[\d.]/.test(token)) left = Number(token);
        else if (token && Object.hasOwn(constants, token)) left = constants[token];
        else {
            if (!token || !Object.hasOwn(functions, token) || tokens[position++] !== '(')
                throw new Error('Expected a value or a known function.');
            const [arity, fn] = functions[token];
            const args = [read()];
            while (tokens[position] === ',') {
                position++;
                args.push(read());
            }
            if (tokens[position++] !== ')' || args.length !== arity)
                throw new Error(
                    token + ' needs ' + arity + ' argument' + (arity === 1 ? '' : 's') + '.',
                );
            left = fn(...args);
        }
        for (;;) {
            const next = tokens[position];
            if (next === '!') {
                position++;
                if (!Number.isInteger(left) || left < 0 || left > 170)
                    throw new Error('Use factorial on whole numbers from 0 to 170.');
                left = Number(factorial(BigInt(left)));
                continue;
            }
            const power = operators[next];
            if (power === undefined || power < minimum) break;
            position++;
            left = powers(next, left, read(power + (next === '^' ? 0 : 1)));
        }
        return left;
    };
    const output = read();
    if (position !== tokens.length) throw new Error('Add an operator or check the parentheses.');
    if (!Number.isFinite(output)) throw new Error('The expression has no finite real result.');
    return output;
}
