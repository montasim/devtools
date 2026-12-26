import { useEffect, useState } from 'react';

import { settingOf } from '@/components/page-types/pdf-run';
import {
    CalcBody,
    CalcDisplay,
    CalcFlag,
    CalcHistory,
    CalcHistoryItem,
    CalcKey,
    CalcKeypad,
    CalcNote,
    CalcSurface,
} from '@/components/ui/calculator';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useToolValues } from '@/hooks/use-tool-values';
import { endTyping } from '@/stores/tool-steps';
import {
    displayNumber,
    evaluate,
    notedNumber,
    plainNumber,
    prettyExpression,
    randomPart,
    type Notation,
} from '@/lib/calculator';
import { t } from '@/lib/language';

type Action = 'second' | 'random' | 'clear' | 'back' | 'equals' | 'mc' | 'mr' | 'mplus' | 'mminus';
type Tone = 'digit' | 'function' | 'memory' | 'operator' | 'clear' | 'equals';
type Key = {
    label: string;
    insert?: string;
    act?: Action;
    title?: string;
    tone?: Tone;
    span?: 'wide' | 'tall';
};

const fn = (label: string, insert: string, title?: string): Key => ({
    label,
    insert,
    title,
    tone: 'function',
});
const op = (label: string, insert: string, title: string): Key => ({
    label,
    insert,
    title,
    tone: 'operator',
});
const digit = (label: string): Key => ({ label, insert: label });

const KEYS: Key[] = [
    fn('sin', 'sin('),
    fn('cos', 'cos('),
    fn('tan', 'tan('),
    fn('ln', 'ln(', 'Natural log'),
    fn('log', 'log(', 'Log base 10'),
    fn('√', 'sqrt(', 'Square root'),
    fn('x²', '^2', 'Square'),
    fn('xʸ', '^', 'Power'),
    fn('n!', '!', 'Factorial'),
    fn('%', '%', 'Percent'),
    fn('(', '('),
    fn(')', ')'),
    fn('π', 'π', 'Pi'),
    fn('e', 'e', 'Euler’s number'),
    fn('|x|', 'abs(', 'Absolute value'),
    { label: 'MC', act: 'mc', title: 'Clear memory', tone: 'memory' },
    { label: 'MR', act: 'mr', title: 'Recall memory', tone: 'memory' },
    { label: 'M+', act: 'mplus', title: 'Add to memory', tone: 'memory' },
    { label: 'M−', act: 'mminus', title: 'Subtract from memory', tone: 'memory' },
    fn('Ans', 'ans', 'Previous answer'),
    digit('7'),
    digit('8'),
    digit('9'),
    op('÷', '/', 'Divide'),
    { label: 'AC', act: 'clear', title: 'Clear', tone: 'clear' },
    digit('4'),
    digit('5'),
    digit('6'),
    op('×', '*', 'Multiply'),
    { label: '⌫', act: 'back', title: 'Backspace', tone: 'clear' },
    digit('1'),
    digit('2'),
    digit('3'),
    op('−', '-', 'Subtract'),
    { label: '=', act: 'equals', title: 'Equals', tone: 'equals', span: 'tall' },
    { label: '0', insert: '0', span: 'wide' },
    digit('.'),
    op('+', '+', 'Add'),
];

const PRO_KEYS: [Key, Key?][] = [
    [{ label: '2nd', act: 'second', title: 'Second functions', tone: 'function' }],
    [fn('sin', 'sin('), fn('sin⁻¹', 'asin(', 'Inverse sine')],
    [fn('cos', 'cos('), fn('cos⁻¹', 'acos(', 'Inverse cosine')],
    [fn('tan', 'tan('), fn('tan⁻¹', 'atan(', 'Inverse tangent')],
    [fn('n!', '!', 'Factorial'), fn('Γ', 'Γ(', 'Gamma')],
    [fn('sinh', 'sinh('), fn('sinh⁻¹', 'asinh(', 'Inverse hyperbolic sine')],
    [fn('cosh', 'cosh('), fn('cosh⁻¹', 'acosh(', 'Inverse hyperbolic cosine')],
    [fn('tanh', 'tanh('), fn('tanh⁻¹', 'atanh(', 'Inverse hyperbolic tangent')],
    [fn('ln', 'ln(', 'Natural log'), fn('eˣ', 'exp(', 'e to a power')],
    [fn('log', 'log(', 'Log base 10'), fn('10ˣ', '10^(', '10 to a power')],
    [fn('sec', 'sec('), fn('sec⁻¹', 'asec(', 'Inverse secant')],
    [fn('csc', 'csc('), fn('csc⁻¹', 'acsc(', 'Inverse cosecant')],
    [fn('cot', 'cot('), fn('cot⁻¹', 'acot(', 'Inverse cotangent')],
    [fn('log₂', 'log2(', 'Log base 2'), fn('2ˣ', '2^(', '2 to a power')],
    [fn('logₙ', 'logn(', 'Log of x, base n'), fn('ⁿ√', 'root(', 'nth root: x, n')],
    [fn('x²', '^2', 'Square'), fn('x³', '^3', 'Cube')],
    [fn('xʸ', '^', 'Power'), fn('x⁻¹', '^-1', 'One over x')],
    [fn('√', 'sqrt(', 'Square root'), fn('∛', 'cbrt(', 'Cube root')],
    [fn('nCr', 'nCr(', 'Combinations: n, r'), fn('nPr', 'nPr(', 'Permutations: n, r')],
    [fn('gcd', 'gcd(', 'Greatest common divisor'), fn('lcm', 'lcm(', 'Least common multiple')],
    [fn('⌊x⌋', 'floor(', 'Round down'), fn('⌈x⌉', 'ceil(', 'Round up')],
    [fn('round', 'round(', 'Round to a whole number'), fn('sgn', 'sgn(', 'Sign')],
    [fn('mod', 'mod(', 'Remainder: a, b')],
    [fn('|x|', 'abs(', 'Absolute value'), fn('%', '%', 'Percent')],
    [
        fn('EE', 'E', 'Times ten to the power'),
        { label: 'Rnd', act: 'random', title: 'Random number from 0 to 1', tone: 'function' },
    ],
    [fn('(', '(')],
    [fn(')', ')')],
    [fn(',', ',', 'Next value')],
    [fn('π', 'π', 'Pi'), fn('τ', 'τ', 'Tau, 2π')],
    [fn('e', 'e', 'Euler’s number'), fn('φ', 'φ', 'Golden ratio')],
];
const SHARED_KEYS = KEYS.slice(KEYS.findIndex((key) => key.act === 'mc'));

const TYPED = /^[0-9.+\-*/^()!%,a-zA-Zπ]$/;
const CONTINUES = /^(?:[+\-*/^!%),]|E$)/;

export function ScientificCalculator({ phone, pro }: { phone: boolean; pro: boolean }) {
    const ctx = useToolValues();
    const [answered, setAnswered] = useState<string>();
    const [second, setSecond] = useState(false);
    const [history, setHistory] = useState<{ expression: string; value: number }[]>([]);
    const expression = String(settingOf(ctx, 'expression') ?? '');
    const angle = String(settingOf(ctx, 'angle') ?? 'Degrees');
    const degrees = angle === 'Degrees';
    const notation = String(settingOf(ctx, 'notation') ?? 'Normal') as Notation;
    const digits = Number(settingOf(ctx, 'digits') ?? 4);
    const shown = (value: number) => notedNumber(value, notation, digits);
    const keys = pro
        ? [...PRO_KEYS.map(([first, other]) => (second && other) || first), ...SHARED_KEYS]
        : KEYS;
    const ans = Number(settingOf(ctx, 'answer')) || 0;
    const mem = Number(settingOf(ctx, 'memory')) || 0;
    const isFresh = answered === expression && plainNumber(ans) === answered;
    const outcome = evaluate(expression, { degrees, gradians: angle === 'Gradians', ans, mem });

    const setExpression = (next: string) => ctx?.set('expression', next);
    const insert = (text: string, typed = false) => {
        const base = isFresh && !CONTINUES.test(text) ? '' : expression;
        const glue =
            typed || text === 'E'
                ? ''
                : /[a-zA-Z]$/.test(base) && /^[a-zA-Z]/.test(text)
                  ? ' '
                  : /[\d.]$/.test(base) && /^\d./.test(text)
                    ? '*'
                    : '';
        setAnswered(undefined);
        setExpression(base + glue + text);
    };
    const act = (action: Action) => {
        if (action === 'second') {
            setSecond((on) => !on);
            return;
        }
        if (action === 'random') {
            insert(randomPart());
            return;
        }
        setAnswered(undefined);
        if (action === 'clear') setExpression('');
        if (action === 'back') setExpression(expression.slice(0, -1).trimEnd());
        if (action === 'mr') insert('mem');
        if (action === 'mc') ctx?.set('memory', 0);
        if (outcome?.value === undefined) return;
        if (action === 'mplus') ctx?.set('memory', Number(plainNumber(mem + outcome.value)));
        if (action === 'mminus') ctx?.set('memory', Number(plainNumber(mem - outcome.value)));
        if (action === 'equals') {
            const value = outcome.value;
            endTyping();
            setHistory((list) => [{ expression, value }, ...list].slice(0, 8));
            ctx?.set('answer', value);
            setExpression(plainNumber(value));
            setAnswered(plainNumber(value));
        }
    };
    const press = (key: Key) => (key.act ? act(key.act) : insert(key.insert ?? ''));

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (event.ctrlKey || event.metaKey || event.altKey || event.defaultPrevented) return;
            const target = event.target instanceof Element ? event.target : null;
            if (event.key === 'Enter' && target?.closest('[data-setting="expression"]')) {
                event.preventDefault();
                act('equals');
                return;
            }
            if (
                target?.closest(
                    'input,textarea,select,button,[contenteditable="true"],[role="dialog"],[role="menu"],[role="listbox"]',
                ) &&
                !(target.closest('button') && TYPED.test(event.key))
            )
                return;
            if (event.key === 'Enter' || event.key === '=') act('equals');
            else if (event.key === 'Backspace') act('back');
            else if (event.key === 'Escape' || event.key === 'Delete') act('clear');
            else if (TYPED.test(event.key)) insert(event.key, true);
            else return;
            event.preventDefault();
        };
        document.addEventListener('keydown', onKey);
        return () => document.removeEventListener('keydown', onKey);
    });

    return (
        <CalcSurface phone={phone}>
            <CalcBody>
                <CalcDisplay
                    flags={
                        <>
                            <ToggleGroup
                                type="single"
                                value={angle}
                                onValueChange={(next) => next && ctx?.set('angle', next)}
                                aria-label={t('Angle')}
                            >
                                <ToggleGroupItem value="Degrees">{t('DEG')}</ToggleGroupItem>
                                <ToggleGroupItem value="Radians">{t('RAD')}</ToggleGroupItem>
                                {pro ? (
                                    <ToggleGroupItem value="Gradians">{t('GRAD')}</ToggleGroupItem>
                                ) : null}
                            </ToggleGroup>
                            <CalcFlag>
                                {t('Ans')} {displayNumber(ans)}
                            </CalcFlag>
                            <CalcFlag active={mem !== 0}>M {displayNumber(mem)}</CalcFlag>
                        </>
                    }
                    expression={prettyExpression(expression)}
                    result={outcome?.value === undefined ? undefined : shown(outcome.value)}
                    error={outcome?.error}
                />
                <CalcKeypad label="Keypad">
                    {keys.map((key) => (
                        <CalcKey
                            key={key.label}
                            label={key.label}
                            title={key.title}
                            tone={key.tone}
                            span={key.span}
                            pressed={key.act === 'second' ? second : undefined}
                            onPress={() => press(key)}
                        />
                    ))}
                </CalcKeypad>
            </CalcBody>
            <CalcHistory title="Recent results">
                {history.length ? (
                    history.map((item, index) => (
                        <CalcHistoryItem
                            key={`${index}-${item.expression}`}
                            expression={prettyExpression(item.expression)}
                            value={shown(item.value)}
                            onPick={() => {
                                setAnswered(undefined);
                                setExpression(item.expression);
                            }}
                        />
                    ))
                ) : (
                    <CalcNote>
                        {t('Press = to keep a result here. Select one to use it again.')}
                    </CalcNote>
                )}
            </CalcHistory>
        </CalcSurface>
    );
}
