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
import { displayNumber, evaluate, plainNumber, prettyExpression } from '@/lib/calculator';

type Action = 'clear' | 'back' | 'equals' | 'mc' | 'mr' | 'mplus' | 'mminus';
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

const TYPED = /^[0-9.+\-*/^()!%,a-zA-Zπ]$/;
const CONTINUES = /^[+\-*/^!%),]/;

export function ScientificCalculator({ phone }: { phone: boolean }) {
    const ctx = useToolValues();
    const [fresh, setFresh] = useState(false);
    const [history, setHistory] = useState<{ expression: string; value: number }[]>([]);
    const expression = String(settingOf(ctx, 'expression') ?? '');
    const degrees = settingOf(ctx, 'angle') !== 'Radians';
    const ans = Number(settingOf(ctx, 'answer')) || 0;
    const mem = Number(settingOf(ctx, 'memory')) || 0;
    const outcome = evaluate(expression, { degrees, ans, mem });

    const setExpression = (next: string) => ctx?.set('expression', next);
    const insert = (text: string, typed = false) => {
        const base = fresh && !CONTINUES.test(text) ? '' : expression;
        const glue = !typed && /[a-zA-Z]$/.test(base) && /^[a-zA-Z]/.test(text) ? ' ' : '';
        setFresh(false);
        setExpression(base + glue + text);
    };
    const act = (action: Action) => {
        setFresh(false);
        if (action === 'clear') setExpression('');
        if (action === 'back') setExpression(expression.slice(0, -1).trimEnd());
        if (action === 'mr') insert('mem');
        if (action === 'mc') ctx?.set('memory', 0);
        if (outcome?.value === undefined) return;
        if (action === 'mplus') ctx?.set('memory', Number(plainNumber(mem + outcome.value)));
        if (action === 'mminus') ctx?.set('memory', Number(plainNumber(mem - outcome.value)));
        if (action === 'equals') {
            const value = outcome.value;
            setHistory((list) => [{ expression, value }, ...list].slice(0, 8));
            ctx?.set('answer', value);
            setExpression(plainNumber(value));
            setFresh(true);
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
                                value={degrees ? 'Degrees' : 'Radians'}
                                onValueChange={(next) => next && ctx?.set('angle', next)}
                                aria-label="Angle"
                            >
                                <ToggleGroupItem value="Degrees">DEG</ToggleGroupItem>
                                <ToggleGroupItem value="Radians">RAD</ToggleGroupItem>
                            </ToggleGroup>
                            <CalcFlag>Ans {displayNumber(ans)}</CalcFlag>
                            <CalcFlag active={mem !== 0}>M {displayNumber(mem)}</CalcFlag>
                        </>
                    }
                    expression={prettyExpression(expression)}
                    result={outcome?.value === undefined ? undefined : displayNumber(outcome.value)}
                    error={outcome?.error}
                />
                <CalcKeypad label="Keypad">
                    {KEYS.map((key) => (
                        <CalcKey
                            key={key.label}
                            label={key.label}
                            title={key.title}
                            tone={key.tone}
                            span={key.span}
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
                            value={displayNumber(item.value)}
                            onPick={() => {
                                setFresh(false);
                                setExpression(item.expression);
                            }}
                        />
                    ))
                ) : (
                    <CalcNote>Press = to keep a result here. Select one to use it again.</CalcNote>
                )}
            </CalcHistory>
        </CalcSurface>
    );
}
